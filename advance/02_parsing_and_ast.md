# Question 02: Parsing and the Abstract Syntax Tree (AST)

## 1. Interview Question

What happens when a JavaScript engine parses code? What is an AST, what are lazy parsing and pre-parsing, and how do tools like Babel, ESLint, and bundlers use ASTs?

## 2. Short Interview Answer

Parsing converts source text into a structured representation in two steps: the **scanner (lexer)** turns characters into **tokens** (keywords, identifiers, punctuators, literals), and the **parser** checks the tokens against the language grammar and builds an **Abstract Syntax Tree (AST)**, a tree of nodes like `VariableDeclaration`, `CallExpression`, and `BinaryExpression`. Syntax errors are found here, **before any code runs**, which is why one syntax error prevents an entire script from executing. Engines also perform **scope analysis** during parsing (which variables are declared where, which are captured by closures). Because parsing everything eagerly is expensive, engines use **lazy parsing**: functions that are not immediately invoked are only **pre-parsed** (checked for syntax errors and scope information, without building a full AST); they are fully parsed when first called. Tooling relies on the same idea: **Babel** and **TypeScript** parse to an AST, transform it, and print code; **ESLint** walks the AST to find patterns; **bundlers** analyze `import`/`export` nodes for tree shaking; **Prettier** reprints the AST in a consistent style.

## 3. Detailed Explanation

### From text to tree

```mermaid
flowchart LR
    T["Source:<br/>const total = price * 2;"] --> L["Scanner / lexer"]
    L --> TK["Tokens:<br/>const · total · = · price · * · 2 · ;"]
    TK --> P["Parser<br/>(grammar rules)"]
    P --> AST
    subgraph AST["AST"]
        VD["VariableDeclaration (const)"] --> VDR["VariableDeclarator"]
        VDR --> ID["Identifier: total"]
        VDR --> BE["BinaryExpression (*)"]
        BE --> L1["Identifier: price"]
        BE --> L2["NumericLiteral: 2"]
    end

    classDef text fill:#e5e7eb,stroke:#374151,color:#000
    classDef stage fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef node fill:#bbf7d0,stroke:#15803d,color:#000
    class T,TK text
    class L,P stage
    class VD,VDR,ID,BE,L1,L2 node
```

**Reading the diagram:** the scanner groups characters into tokens; the parser applies grammar rules to build a tree. Whitespace, comments, and punctuation like `;` usually do not appear as nodes: that is what makes the tree "abstract".

### Eager vs lazy parsing

| | Eager (full) parse | Lazy (pre-parse) |
|---|---|---|
| Builds full AST | Yes | No |
| Finds syntax errors | Yes | Yes |
| Records scope info | Yes | Yes (enough to resolve closures later) |
| Cost | Higher | Lower |
| When | Top-level code, functions called immediately | Inner functions not yet called |

If a lazily parsed function is called, it must be parsed **again**, fully. V8 uses heuristics to avoid double work: for example, a function wrapped in parentheses (`(function () { ... })()`, the IIFE pattern) is assumed to run immediately and is parsed eagerly.

### Early errors

The spec defines **early errors** that must be reported before execution: duplicate `let` declarations, invalid `return` at top level of a script, `await` in the wrong context, octal literals in strict mode, and others. The whole script fails, not just the line with the error.

### AST tooling

| Tool | Uses the AST to |
|---|---|
| Babel | Transform modern syntax to older syntax, run plugins (JSX → function calls) |
| TypeScript | Type-check and strip types |
| ESLint | Detect patterns and enforce rules |
| Prettier | Reprint code in a canonical format |
| Bundlers (Rollup, esbuild, webpack) | Resolve imports, tree-shake, minify, scope-hoist |
| Codemods (jscodeshift) | Large-scale automated refactoring |

The **ESTree** specification defines a common AST format shared by many of these tools (Acorn, ESLint's Espree, and others).

## 4. Code Examples

### Example 1: A syntax error stops the entire script

```javascript
console.log("Does this line run?");

function broken() {
  let value = 1;
  let value = 2; // early error: duplicate declaration
}
// SyntaxError
```

**Explanation:** the duplicate `let` is detected during parsing, so even the first `console.log` never runs. This differs from runtime errors (like calling an undefined function), which only stop execution at that point.

### Example 2: Inspecting an AST with Acorn

```javascript
// npm install acorn
import { parse } from "acorn";

const ast = parse("const total = price * 2;", { ecmaVersion: "latest" });
const declaration = ast.body[0];

console.log(declaration.type);                      // "VariableDeclaration"
console.log(declaration.kind);                      // "const"
console.log(declaration.declarations[0].id.name);   // "total"
console.log(declaration.declarations[0].init.type); // "BinaryExpression"
console.log(declaration.declarations[0].init.operator); // "*"
```

**Explanation:** Acorn produces an ESTree AST. Tools like [AST Explorer](https://astexplorer.net) show these trees interactively and are useful for writing lint rules and Babel plugins.

### Example 3: A custom ESLint rule (walks the AST)

```javascript
// eslint-plugin-local/no-console-log.js
export default {
  meta: {
    type: "suggestion",
    messages: { avoid: "Use the logger instead of console.log." },
  },
  create(context) {
    return {
      // Called for every CallExpression node in the AST
      CallExpression(node) {
        const callee = node.callee;
        if (
          callee.type === "MemberExpression" &&
          callee.object.type === "Identifier" &&
          callee.object.name === "console" &&
          callee.property.type === "Identifier" &&
          callee.property.name === "log"
        ) {
          context.report({ node, messageId: "avoid" });
        }
      },
    };
  },
};
```

**Explanation:** lint rules register visitor functions for node types. ESLint parses the file once and calls the visitors while traversing the tree. Matching on AST structure is more robust than regular expressions over text (it ignores strings and comments that merely contain `console.log`).

### Example 4: A tiny Babel-style transform

```javascript
// npm install @babel/core
import { transformSync } from "@babel/core";

// Plugin: replace `__DEV__` with `false` (dead-code elimination happens later in minifiers)
const replaceDevFlag = ({ types: t }) => ({
  visitor: {
    Identifier(path) {
      if (path.node.name === "__DEV__" && !path.scope.hasBinding("__DEV__")) {
        path.replaceWith(t.booleanLiteral(false));
      }
    },
  },
});

const { code } = transformSync("if (__DEV__) { console.log('debug'); }", {
  plugins: [replaceDevFlag],
});
console.log(code); // "if (false) {\n  console.log('debug');\n}"
```

**Explanation:** Babel parses to an AST, the visitor replaces matching nodes, and the generator prints new code. `path.scope.hasBinding` uses scope analysis to avoid replacing a local variable that happens to share the name. Bundlers use the same technique for `process.env.NODE_ENV` replacement.

### Example 5: Eager parsing hints

```javascript
// Lazily pre-parsed: not called during startup
function rarelyUsed() {
  return [1, 2, 3].map((n) => n * 2);
}

// Parenthesized function expression: V8 heuristically parses it eagerly,
// because it is likely to be invoked immediately (IIFE)
const config = (function () {
  return { mode: "production" };
})();

console.log(config.mode);  // "production"
console.log(rarelyUsed()); // [2, 4, 6] (fully parsed now, on first call)
```

**Explanation:** these heuristics are engine-specific and can change. Do not wrap functions in parentheses blindly; measure with real tooling (V8's code coverage and startup profiles) if parse time matters.

## 5. Real-World Use Cases

- **Build tooling:** transpiling TypeScript/JSX, minification, tree shaking.
- **Code quality:** custom ESLint rules for team conventions.
- **Refactoring at scale:** codemods for API migrations (React, Next.js version upgrades).
- **Security tooling:** static analysis that finds `eval`, `innerHTML` assignments, or unsafe patterns.
- **Startup performance:** understanding why large bundles slow down page load.

## 6. Common Interview Follow-Up Questions

**Q: What is the difference between a token and an AST node?**
A: Tokens are flat lexical units; AST nodes represent grammatical structure and nest into a tree.

**Q: Why does one syntax error break the whole file?**
A: The file must be parsed successfully before it can execute; syntax errors are found during parsing.

**Q: What is ASI from the parser's perspective?**
A: Automatic Semicolon Insertion: the parser inserts semicolons when the next token cannot continue the statement, according to specific rules.

**Q: What is ESTree?**
A: A community specification for the shape of JavaScript AST nodes used by many tools.

## 7. Common Mistakes and Best Practices

- **Mistake:** writing code transforms with regular expressions instead of ASTs.
- **Mistake:** ignoring scope when transforming identifiers (renaming shadowed variables).
- **Mistake:** assuming lazy-parsing heuristics are stable across engines.
- **Best practice:** use AST Explorer to design lint rules and transforms.
- **Best practice:** keep bundles small; parsing cost scales with code size.

## 8. Key Takeaways

- Scanner → tokens; parser → AST; syntax errors are detected before execution.
- Lazy pre-parsing defers full parsing of functions until they are called.
- Scope analysis during parsing enables closures and optimizations.
- Babel, ESLint, Prettier, TypeScript, and bundlers all work on ASTs.
- ASTs make code transformations reliable and scope-aware.

## References

- [V8 blog: Blazingly fast parsing, part 1: optimizing the scanner](https://v8.dev/blog/scanner)
- [V8 blog: Blazingly fast parsing, part 2: lazy parsing](https://v8.dev/blog/preparser)
- [ESTree specification](https://github.com/estree/estree)
- [AST Explorer](https://astexplorer.net/)
- [ESLint: Custom Rules](https://eslint.org/docs/latest/extend/custom-rules)
- [Babel Plugin Handbook](https://github.com/jamiebuilds/babel-handbook/blob/master/translations/en/plugin-handbook.md)
