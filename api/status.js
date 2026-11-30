const { MODEL } = require("../lib/ai");

module.exports = function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET");
    return res.end(
      JSON.stringify({ error: "Use GET to check analyst status." }),
    );
  }
  res.statusCode = 200;
  return res.end(
    JSON.stringify({
      configured: Boolean(process.env.GEMINI_API_KEY),
      model: MODEL,
    }),
  );
};
