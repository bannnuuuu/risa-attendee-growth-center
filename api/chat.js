const { runAI } = require("../lib/ai");

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.setHeader("Allow", "POST");
    return res.end(JSON.stringify({ error: "Use POST to ask the analyst." }));
  }

  try {
    const body = req.body || {};
    if (Buffer.byteLength(JSON.stringify(body)) > 250000) {
      res.statusCode = 413;
      return res.end(
        JSON.stringify({
          error:
            "Request is too large. Keep the workspace snapshot under 250 KB.",
        }),
      );
    }
    if (!body.snapshot || !Array.isArray(body.messages)) {
      res.statusCode = 400;
      return res.end(
        JSON.stringify({
          error:
            "The current workspace snapshot and conversation are required.",
        }),
      );
    }
    const result = await runAI(body);
    res.statusCode = 200;
    return res.end(JSON.stringify(result));
  } catch (error) {
    res.statusCode = error.status || 500;
    return res.end(
      JSON.stringify({
        error: error.message || "The analyst could not answer this request.",
      }),
    );
  }
};
