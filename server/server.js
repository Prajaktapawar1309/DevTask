require("dotenv").config();

const { createServer } = require("node:http");
const { Server } = require("socket.io");
const app = require("./app");
const connectDatabase = require("./config/db");
const configureSocket = require("./sockets/socketHandler");
const { startReminderJobs } = require("./jobs/reminderJob");

async function startServer() {
  await connectDatabase();

  const server = createServer(app);
  const io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    },
  });
  configureSocket(io);
  startReminderJobs();
  const port = Number(process.env.PORT) || 5000;

  server.listen(port, () => {
    console.log(`DevTask API listening on http://localhost:${port}`);
  });

  return server;
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error(`Server startup failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = startServer;
