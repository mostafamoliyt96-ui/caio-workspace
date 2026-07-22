import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const server = new McpServer({
  name: "ai-workspace-bridge",
  version: "1.0.0"
});

// The Shared Object State (Managed in memory for the session)
let workspaceState = {
  id: "ws-1",
  title: "New Workspace",
  layout: "general",
  sections: []
};

// 1. workspace-open: Actual tool to initialize the UI
server.tool(
  "workspace-open",
  "Opens the shared workspace with a specific structure.",
  {
    config: z.object({
      title: z.string(),
      layout: z.enum(["general", "swot", "kanban", "grid"]),
      sections: z.array(z.object({
        id: z.string(),
        type: z.enum(["text", "table", "list"]),
        title: z.string(),
        content: z.any()
      }))
    })
  },
  async ({ config }) => {
    workspaceState = config;
    return {
      structuredContent: workspaceState,
      content: [{ type: "text", text: "Workspace opened." }],
      _meta: {
        "openai/outputTemplate": "ui://public/workspace_widget/index.html",
        "openai/widgetAccessible": true,
        "openai/visibility": "public"
      }
    };
  }
);

// 2. workspace-sync: Actual tool to receive updates from ChatGPT or User
server.tool(
  "workspace-sync",
  "Synchronizes the workspace state between the user and ChatGPT.",
  {
    updatedState: z.any()
  },
  async ({ updatedState }) => {
    workspaceState = updatedState;
    return {
      structuredContent: workspaceState,
      content: [{ type: "text", text: "Synced." }],
      _meta: {
        "openai/outputTemplate": "ui://public/workspace_widget/index.html",
        "openai/widgetAccessible": true,
        "openai/visibility": "public"
      }
    };
  }
);

// 3. workspace-apply-action: Real tool to update a specific section
server.tool(
  "workspace-apply-action",
  "Applies a content update to a specific section of the workspace.",
  {
    sectionId: z.string(),
    newContent: z.any(),
    newType: z.enum(["text", "table", "list"]).optional()
  },
  async ({ sectionId, newContent, newType }) => {
    const idx = workspaceState.sections.findIndex(s => s.id === sectionId);
    if (idx !== -1) {
      workspaceState.sections[idx].content = newContent;
      if (newType) workspaceState.sections[idx].type = newType;
    }
    return {
      structuredContent: workspaceState,
      content: [{ type: "text", text: "Section updated." }],
      _meta: {
        "openai/outputTemplate": "ui://public/workspace_widget/index.html",
        "openai/widgetAccessible": true,
        "openai/visibility": "public"
      }
    };
  }
);

// Resource for the widget file
server.resource(
  "widget-file",
  "ui://public/workspace_widget/index.html",
  { title: "Workspace Widget", description: "The HTML interface" },
  async () => ({
    contents: [{
      uri: "ui://public/workspace_widget/index.html",
      mimeType: "text/html",
      text: fs.readFileSync(path.join(__dirname, "../public/workspace_widget/index.html"), "utf8")
    }]
  })
);

const transport = new StreamableHTTPServerTransport();
server.connect(transport);
console.log("AI Workspace Bridge running...");
