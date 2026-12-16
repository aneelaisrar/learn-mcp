
import { describe, it, expect } from "vitest";
import { exports } from "cloudflare:workers";

const worker = exports as unknown as {
  default: {
    fetch: (
      input: RequestInfo | URL,
      init?: RequestInit
    ) => Promise<Response>;
  };
};

async function callTool(
  name: string,
  args: Record<string, unknown> = {}
) {
  const response = await worker.default.fetch(
    "http://example.com/mcp",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      }),
    }
  );

  expect(response.ok).toBe(true);

  const raw = await response.text();
  const dataLine = raw
    .split("\n")
    .find((line) => line.startsWith("data: "));

  if (!dataLine) {
    throw new Error(`No MCP response data received: ${raw}`);
  }

  return JSON.parse(dataLine.slice(6));
}

describe("MCP Notes tools", () => {
  it("creates, lists, retrieves, and deletes a note", async () => {
    const title = "Vitest Test Note";
    const content = "Testing Step 02 Notes tools.";

    const created = await callTool("create_note", {
      title,
      content,
    });

    expect(created.error).toBeUndefined();
    expect(created.result?.structuredContent?.title).toBe(title);
    expect(created.result?.structuredContent?.content).toBe(content);

    const noteId = created.result.structuredContent.id;
    expect(noteId).toBeTruthy();

    const listed = await callTool("list_notes");

    expect(listed.result?.structuredContent?.notes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: noteId, title, content }),
      ])
    );

    const retrieved = await callTool("get_note", { id: noteId });

    expect(retrieved.result?.structuredContent?.id).toBe(noteId);
    expect(retrieved.result?.structuredContent?.title).toBe(title);

    const deleted = await callTool("delete_note", { id: noteId });

    expect(deleted.result?.structuredContent?.success).toBe(true);

    const missing = await callTool("get_note", { id: noteId });

    expect(missing.result?.isError).toBe(true);
  });
});

