const request = require("supertest");
const { randomUUID } = require("node:crypto");
const { Pool } = require("pg");
const { createApp } = require("../server/app");
const url = process.env.TEST_DATABASE_URL;
// Always use a dedicated test database. Tables are initialized if absent.
(url ? test : test.skip)(
  "PostgreSQL handles concurrent duplicates, money, session persistence and filters",
  async () => {
    const env = { DATABASE_URL: url, OWNER_PASSWORD: "testing-owner-123" };
    const unique = randomUUID();
    const invoice = {
      vendor: "Test " + unique,
      invoiceNumber: unique,
      total: "123.45",
      tax: 3.45,
      date: "2025-01-12",
      category: "Travel",
    };
    const app = createApp(env),
      conn = new Pool({ connectionString: url });
    const api = request.agent(app);
    const login = () =>
      api
        .post("/api/session")
        .send({ password: env.OWNER_PASSWORD })
        .expect(200);
    try {
      await login();
      const responses = await Promise.all(
        [1, 2].map(() => api.post("/api/expenses").send(invoice)),
      );
      expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
      const row = responses.find((r) => r.status === 201).body;
      expect(row.total).toBe(123.45);
      await api
        .patch("/api/expenses/" + row.id + "/status")
        .send({ status: "Approved" })
        .expect(200);
      await api.delete("/api/session").expect(200);
      await api.get("/api/expenses?search=" + unique).expect(200, []);
      await login();
      const {
        body: [found],
      } = await api
        .get("/api/expenses")
        .query({ search: unique, status: "Approved", category: "Travel" })
        .expect(200);
      expect(found.id).toBe(row.id);
      const stats = (await api.get("/api/analytics?month=2025-01").expect(200))
        .body;
      expect(stats.total).toBeGreaterThanOrEqual(123.45);
      await api.delete("/api/expenses/" + row.id).expect(204);
    } finally {
      await app.locals.close();
      try {
        await conn.query(
          "DELETE FROM expenseiq_expenses WHERE invoice_number=$1",
          [unique],
        );
      } finally {
        await conn.end();
      }
    }
  },
  30000,
);
