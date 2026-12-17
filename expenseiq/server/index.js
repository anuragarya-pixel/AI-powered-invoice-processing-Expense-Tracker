const { createApp } = require("./app");
const app = createApp();
const server = app.listen(Number(process.env.PORT || 3000), "127.0.0.1", () => {
  console.log("http://127.0.0.1:" + server.address().port);
});
if (process.env.BRIDGE_SECRET) {
  process.stdin.resume();
  process.stdin.on("end", () => server.close(() => process.exit()));
}
