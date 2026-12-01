import "dotenv/config";
import app from "./app.js";
import { databaseReady } from "./database/init.js";

const PORT = Number(process.env.PORT) || 8080;

try {
  await databaseReady;
  app.listen(PORT, () => {
    console.log(`Servidor roda na porta: ${PORT}`);
  });
} catch (error) {
  console.error("Não foi possível inicializar o banco SQLite:", error);
  process.exitCode = 1;
}
