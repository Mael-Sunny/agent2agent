import { Mastra } from "@mastra/core";
import { PinoLogger } from "@mastra/loggers";
import { LibSQLStore } from "@mastra/libsql";
import { interviewerAgent } from "./agents/interviewer-agent";
import { evaluatorAgent } from "./agents/evaluator-agent";

export const mastra = new Mastra({
  agents: {
    interviewerAgent, // user-facing: conducts the interview, has memory
    evaluatorAgent, // internal: pure stateless scorer - no memory needed
  },

  storage: new LibSQLStore({
    id: "interview-coach-storage",
    url: "file:./mastra.db",
  }),

  logger: new PinoLogger({
    name: "A2A-Interview-Coach",
    level: "info",
  }),
});
