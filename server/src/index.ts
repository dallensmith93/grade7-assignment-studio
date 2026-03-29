import "dotenv/config";
import cors from "cors";
import express from "express";
import assignmentsRouter from "./routes/assignments.js";
import { getDb, resolveDbPath } from "./db/sqlite.js";

try {
  getDb();
} catch (err) {
  console.error("Failed to open SQLite database:", err);
  process.exit(1);
}

const app = express();
const port = Number(process.env.PORT) || 8787;
const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(
  cors({
    origin: clientOrigin,
    credentials: true,
    allowedHeaders: ["Content-Type", "X-Teacher-Id"],
  }),
);
app.use(express.json({ limit: "512kb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    database: "sqlite",
    dbPath: resolveDbPath(),
  });
});

app.use("/api/assignments", assignmentsRouter);

app.listen(port, () => {
  console.log(`API http://localhost:${port}`);
  console.log(`SQLite ${resolveDbPath()}`);
});
