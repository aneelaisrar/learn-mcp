import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

interface Env {
  NOTES: KVNamespace;
}

interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

const NOTE_PREFIX = "note:";

function createServer(notesKV: KVNamespace) {
  const server = new McpServer({
    name: "learn-mcp-step-02",
    version: "1.0.0",
  });

  // Tool 1: List all notes
  server.registerTool(
    "list_notes",
    {
      title: "List Notes",
      description:
        "Lists all saved notes, including their IDs, titles, and timestamps. Use this when the user asks to see or find their saved notes.",
      inputSchema: z.object({}),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
      },
    },
    async () => {
      try {
        const notes: Note[] = [];
        let cursor: string | undefined;

        do {
          const page = await notesKV.list(
            cursor
              ? { prefix: NOTE_PREFIX, cursor }
              : { prefix: NOTE_PREFIX }
          );

          const pageNotes = await Promise.all(
            page.keys.map((key) =>
              notesKV.get<Note>(key.name, "json")
            )
          );

          for (const note of pageNotes) {
            if (note) notes.push(note);
          }

          cursor = page.list_complete ? undefined : page.cursor;
        } while (cursor);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({ count: notes.length, notes }, null, 2),
            },
          ],
          structuredContent: {
            count: notes.length,
            notes,
          },
        };
      } catch {
        return {
          content: [
            {
              type: "text" as const,
              text: "Unable to list notes. Please try again.",
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Tool 2: Get one note
  server.registerTool(
    "get_note",
    {
      title: "Get Note",
      description:
        "Retrieves one saved note using its exact note ID. Use this when the user wants to read a specific note.",
      inputSchema: z.object({
        id: z.string().trim().min(1).describe("The exact ID of the note."),
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
      },
    },
    async ({ id }) => {
      try {
        const note = await notesKV.get<Note>(
          `${NOTE_PREFIX}${id}`,
          "json"
        );

        if (!note) {
          return {
            content: [
              {
                type: "text" as const,
                text: `Note not found: ${id}. Check the ID or use list_notes to see available notes.`,
              },
            ],
            isError: true,
          };
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(note, null, 2),
            },
          ],
          structuredContent: note,
        };
      } catch {
        return {
          content: [
            {
              type: "text" as const,
              text: "Unable to retrieve this note. Please try again.",
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Tool 3: Create a note
  server.registerTool(
    "create_note",
    {
      title: "Create Note",
      description:
        "Creates and permanently saves a new note with a title and content. Use this when the user explicitly asks to save or create a note.",
      inputSchema: z.object({
        title: z.string().trim().min(1).max(100)
          .describe("A short title for the note, up to 100 characters."),
        content: z.string().trim().min(1).max(10000)
          .describe("The note content, up to 10000 characters."),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
      },
    },
    async ({ title, content }) => {
      try {
        const now = new Date().toISOString();

        const note: Note = {
          id: crypto.randomUUID(),
          title,
          content,
          createdAt: now,
          updatedAt: now,
        };

        await notesKV.put(
          `${NOTE_PREFIX}${note.id}`,
          JSON.stringify(note)
        );

        return {
          content: [
            {
              type: "text" as const,
              text: `Note created successfully:\n${JSON.stringify(note, null, 2)}`,
            },
          ],
          structuredContent: note,
        };
      } catch {
        return {
          content: [
            {
              type: "text" as const,
              text: "Unable to create the note. Please try again.",
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Tool 4: Delete a note
  server.registerTool(
    "delete_note",
    {
      title: "Delete Note",
      description:
        "Permanently deletes one saved note using its exact note ID. Use only when the user clearly asks to delete that note.",
      inputSchema: z.object({
        id: z.string().trim().min(1).describe("The exact ID of the note to delete."),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
      },
    },
    async ({ id }) => {
      try {
        const key = `${NOTE_PREFIX}${id}`;
        const note = await notesKV.get<Note>(key, "json");

        if (!note) {
          return {
            content: [
              {
                type: "text" as const,
                text: `Note not found: ${id}. Use list_notes to check available notes.`,
              },
            ],
            isError: true,
          };
        }

        await notesKV.delete(key);

        return {
          content: [
            {
              type: "text" as const,
              text: `Note "${note.title}" deleted successfully.`,
            },
          ],
          structuredContent: {
            success: true,
            deletedId: id,
            deletedTitle: note.title,
          },
        };
      } catch {
        return {
          content: [
            {
              type: "text" as const,
              text: "Unable to delete this note. Please try again.",
            },
          ],
          isError: true,
        };
      }
    }
  );

  return server;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const handler = createMcpHandler(() => createServer(env.NOTES));
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;

