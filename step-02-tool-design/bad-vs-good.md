# Bad Tool vs Good Tool Design

## 1. Badly Designed Tool

Example:

```typescript
server.registerTool(
  "do_stuff",
  {},
  async (args) => {
    // The tool has no clear purpose or instructions.
    return {
      content: [
        {
          type: "text",
          text: "Done",
        },
      ],
    };
  }
);
```

### Problems

- The name `do_stuff` does not explain what the tool does.
- There is no useful description.
- The input schema is missing.
- The model cannot understand when to use this tool.
- The output does not provide useful structured data.
- There are no safety annotations.

## 2. Well-Designed Tool

Example from our project:

```typescript
server.registerTool(
  "create_note",
  {
    title: "Create Note",
    description:
      "Creates and permanently saves a new note with a title and content. Use this when the user explicitly asks to save or create a note.",
    inputSchema: z.object({
      title: z.string().trim().min(1).max(100),
      content: z.string().trim().min(1).max(10000),
    }),
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
    },
  },
  async ({ title, content }) => {
    // Save note and return structured content.
  }
);
```

### Why the Good Tool Is Better

- Its name clearly describes its purpose.
- Its description tells the model when to use it.
- Its schema requires valid title and content.
- String limits prevent excessively large inputs.
- Structured output gives the model machine-readable results.
- Annotations communicate the tool's side-effect behavior.

## 3. Comparison

| Feature | Bad Tool | Good Tool |
|---|---|---|
| Name | Vague | Clear |
| Description | Missing | Specific |
| Input schema | Missing | Validated |
| Output | Unclear | Structured |
| Annotations | Missing | Included |
| Model selection | Confusing | Easier |

## Conclusion

Good MCP tool design helps AI models select the correct tool, provide valid arguments, understand results, and handle errors safely. Clear names, useful descriptions, strict schemas, structured outputs, and annotations make tools more reliable.