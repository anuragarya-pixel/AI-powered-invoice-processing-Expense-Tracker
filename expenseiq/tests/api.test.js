const request = require("supertest");
const { createApp } = require("../server/app");
const { monthOf } = require("../server/domain");
const { normalize, completion } = require("../server/ai");
const path = require("node:path");
const sample = path.resolve(__dirname, "../samples/example-invoice.pdf");
const base = {
  vendor: "Tulip Tea",
  invoiceNumber: "AB-44",
  date: "2025-02-10",
  category: "Food",
  tax: "123.09",
  total: 1500,
};
const password = "test-owner-password";
let app, client;
beforeEach(() => {
  app = createApp({});
  client = request.agent(app);
});
afterEach(async () => {
  await app.locals.close();
});
test("dashboard totals are consistent with the demo rows", async () => {
  const { body: a } = await client.get("/api/analytics").expect(200);
  expect(a).toMatchObject({
    total: 84560,
    invoices: 48,
    flagged: 4,
    month: monthOf(),
  });
  expect(a.statuses[0].count).toBe(7);
  expect(a.categories.reduce((n, c) => n + c.total, 0)).toBe(a.total);
  expect(a.monthly).toHaveLength(6);
  expect(a.vendors).toHaveLength(5);
});
test("create, retrieve, approve, edit, filter, reject and delete", async () => {
  const { body: r } = await client.post("/api/expenses").send(base).expect(201);
  expect(r).toMatchObject({
    flagged: false,
    limit: 1500,
    status: "Pending",
    tax: 123.09,
  });
  const url = "/api/expenses/" + r.id;
  expect((await client.get(url).expect(200)).body).toEqual(r);
  await client
    .patch(url + "/status")
    .send({ status: "Approved" })
    .expect(200);
  const edit = await client
    .put(url)
    .send({ ...base, total: "1500.01" })
    .expect(200);
  expect(edit.body).toMatchObject({ flagged: true, status: "Pending" });
  const filtered = await client
    .get("/api/expenses")
    .query({
      search: "tuLIP",
      flagged: true,
      status: "Pending",
      category: "Food",
      from: "2025-02-09",
      to: "2025-02-15",
    })
    .expect(200);
  expect(filtered.body).toEqual([edit.body]);
  await client
    .patch(url + "/status")
    .send({ status: "Rejected" })
    .expect(200);
  expect((await client.get("/api/analytics?month=2025-02")).body).toMatchObject(
    { invoices: 1, flagged: 1, total: 0 },
  );
  await client.delete(url).expect(204);
  await client.get(url).expect(404);
  await client.delete(url).expect(404);
});
test("duplicates are blocked for create and edit despite spaces or case", async () => {
  await client.post("/api/expenses").send(base).expect(201);
  await client
    .post("/api/expenses")
    .send({ ...base, vendor: "tuLiP   TEA", invoiceNumber: " ab-44 " })
    .expect(409);
  const other = await client
    .post("/api/expenses")
    .send({ ...base, vendor: "Another vendor" })
    .expect(201);
  await client
    .put("/api/expenses/" + other.body.id)
    .send(base)
    .expect(409);
});
test("limit changes update existing flags and stay isolated by session", async () => {
  const {
    body: [travel],
  } = await client.get("/api/policies").expect(200);
  await client
    .put("/api/policies/" + travel.id)
    .send({ limit: 12500 })
    .expect(200);
  expect((await client.get("/api/analytics")).body.flagged).toBe(3);
  expect((await request(app).get("/api/analytics")).body.flagged).toBe(4);
  await client
    .put("/api/policies/" + travel.id)
    .send({ limit: -10 })
    .expect(400);
});
test.each([
  { vendor: "" },
  { invoiceNumber: null },
  { tax: 1600 },
  { total: "20.012" },
  { total: -15 },
  { tax: "" },
  { category: "Ghost" },
  { date: "2026-02-29" },
  { date: "2025-04-31" },
])("rejects invalid fields %j", async (fields) => {
  await client
    .post("/api/expenses")
    .send({ ...base, ...fields })
    .expect(400);
});
test("rejects malformed requests and handles literal wildcard searches", async () => {
  await client
    .patch("/api/expenses/1/status")
    .send({ status: "Flagged" })
    .expect(400);
  await client.get("/api/expenses/abc").expect(400);
  await client.get("/api/analytics?month=2025-13").expect(400);
  await client.get("/api/expenses?search=%25").expect(200, []);
  await client.post("/api/expenses").type("json").send("{").expect(400);
});
test("extracting the sample PDF produces a draft without writing any record", async () => {
  const r = await client
    .post("/api/invoices/extract")
    .attach("file", sample)
    .expect(200);
  expect(r.body.draft).toEqual({
    vendor: "Copper Kettle",
    invoiceNumber: "CK-2048",
    date: "2026-12-14",
    category: "Food",
    tax: "90.00",
    total: "1890.00",
  });
  expect(r.body.previews).toHaveLength(1);
  await client.get("/api/expenses?search=CK-2048").expect(200, []);
});
test("rejects spoofed, damaged and oversized files", async () => {
  const url = "/api/invoices/extract";
  await client
    .post(url)
    .attach("file", Buffer.from("hello"), "a.pdf")
    .expect(415);
  await client
    .post(url)
    .attach("file", Buffer.from("%PDF-damaged"), "a.pdf")
    .expect(422);
  await client
    .post(url)
    .attach("file", Buffer.alloc(5242881), "a.png")
    .expect(413);
});
test("guest access never spends a configured key, private mode requires owner login", async () => {
  const privateApp = createApp({
    PRIVATE_ONLY: "true",
    OWNER_PASSWORD: password,
    GROQ_API_KEY: "fixture",
  });
  const visitor = request.agent(privateApp);
  try {
    expect((await visitor.get("/api/workspace")).body.locked).toBe(true);
    await visitor.post("/api/session").send({ password: "wrong" }).expect(401);
    await visitor.get("/api/expenses").expect(401);
    await visitor.post("/api/session").send({ password }).expect(200);
    await visitor.get("/api/expenses").expect(200);
    await visitor.delete("/api/session").expect(200);
    await visitor.get("/api/expenses").expect(401);
  } finally {
    await privateApp.locals.close();
  }
});
test.each(["Groq", "Gemini"])(
  "%s adapter uses image bytes and parses a mocked JSON draft",
  async (service) => {
    const ai = jest.fn(async () => ({
      status: 200,
      ok: true,
      json: async () => ({
        choices: [
          {
            message: { content: JSON.stringify({ ...base, currency: "INR" }) },
          },
        ],
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify({ ...base, currency: "INR" }) }],
            },
          },
        ],
      }),
    }));
    const api = createApp(
      {
        OWNER_PASSWORD: password,
        [service.toUpperCase() + "_API_KEY"]: "fixture",
      },
      ai,
    );
    const c = request.agent(api);
    const upload = () =>
      c
        .post("/api/invoices/extract")
        .field("mode", "ai")
        .attach("file", sample);
    try {
      await upload().expect(403);
      expect(ai).not.toHaveBeenCalled();
      await c.post("/api/session").send({ password }).expect(200);
      const r = await upload().expect(200);
      expect(r.body.source).toBe(service);
      expect(r.body.draft.total).toBe("1500");
      expect(ai.mock.calls[0][1].body).toContain("/9j/");
    } finally {
      await api.locals.close();
    }
  },
);
test("quota and non-INR amounts are handled explicitly", async () => {
  expect(normalize({ ...base, currency: "USD" }).draft.total).toBe("");
  await expect(
    completion({ GROQ_API_KEY: "fixture" }, "test", [], false, async () => ({
      status: 429,
    })),
  ).rejects.toMatchObject({ status: 429 });
});

test("temporary owner records remain separate from the browser demo on logout", async () => {
  const server = createApp({ OWNER_PASSWORD: password });
  const c = request.agent(server);
  try {
    await c.post("/api/session").send({ password }).expect(200);
    await c.post("/api/expenses").send(base).expect(201);
    await c.delete("/api/session").expect(200);
    await c.get("/api/expenses?search=AB-44").expect(200, []);
  } finally {
    await server.locals.close();
  }
});
test("assistant shares aggregate metrics only, limited to signed-in sessions", async () => {
  const transport = jest.fn(async () => ({
    status: 200,
    ok: true,
    json: async () => ({
      choices: [{ message: { content: "Based on your summary." } }],
    }),
  }));
  const server = createApp(
    { OWNER_PASSWORD: password, GROQ_API_KEY: "fixture" },
    transport,
  );
  const c = request.agent(server);
  const ask = () =>
    c
      .post("/api/assistant")
      .send({ month: monthOf(), question: "Which category leads?" });
  try {
    await ask().expect(403);
    await c.post("/api/session").send({ password }).expect(200);
    await ask().expect(200, { answer: "Based on your summary." });
    const body = transport.mock.calls[0][1].body;
    expect(body).toContain("84560");
    expect(body).not.toMatch(/MakeMyTrip|Amazon Business|INV-/);
  } finally {
    await server.locals.close();
  }
});
