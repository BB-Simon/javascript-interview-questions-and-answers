# JavaScript Interview Preparation

A structured, three-level collection of **151 JavaScript interview questions with in-depth answers**, from language fundamentals to engine internals, asynchronous systems, architecture, security, and testing. Every question lives in its own Markdown file and follows the same format, so you can study it like a book or jump straight to a topic.

## Objectives

- Build a **complete, accurate mental model** of JavaScript, from syntax to how engines execute code.
- Practice answering questions the way interviewers expect: a **short, confident answer first**, then depth on request.
- Learn from **runnable, modern ES2015+ code examples** with expected output, common mistakes, and best-practice versions.
- Understand concepts visually through **Mermaid diagrams** of execution flows, data structures, and architectures.
- Prepare for **follow-up questions** and real-world discussions, not just definitions.

## Directory Structure

```text
javascript-interview-questions-answers/
├── README.md                 ← you are here
├── basic/                    ← 50 questions: language fundamentals
│   ├── 01_what_is_javascript.md
│   ├── ...
│   └── 50_events_and_event_listeners.md
├── intermediate/             ← 50 questions: scope, closures, this, OOP, FP, async, modules
│   ├── 01_execution_context.md
│   ├── ...
│   └── 50_settimeout_and_setinterval.md
├── advance/                  ← 51 questions: internals, concurrency, patterns, performance, security
│   ├── 01_javascript_engine_pipeline.md
│   ├── ...
│   └── 51_testing_strategies.md
├── output/                   ← generated PDF books (basic.pdf, intermediate.pdf, advanced.pdf)
├── scripts/                  ← PDF generation and validation scripts
├── styles/                   ← book design system (CSS)
├── templates/                ← book, cover and table-of-contents templates
└── package.json
```

Files are numbered in the recommended reading order and named in `lowercase_with_underscores`.

## PDF Books

The whole library is also available as three print-ready A4 books in `output/`:

| Book | Source folder | Output file |
|---|---|---|
| Basic Level | `basic/` | `output/basic.pdf` |
| Intermediate Level | `intermediate/` | `output/intermediate.pdf` |
| Advanced Level | `advance/` | `output/advanced.pdf` |

Each book contains a cover, a clickable table of contents with page numbers, an introduction to the level, every question of that level in order (with all code, diagrams, and references), and a closing practice section. PDF bookmarks mirror the question structure.

### Generating the PDFs

Requirements: Node.js 20 or newer.

```bash
npm install                      # installs Playwright, markdown-it, Shiki, Mermaid, fonts, pdf-lib, pdf.js
npx playwright install chromium  # downloads Chromium for Playwright (once)

npm run pdf:all                  # generate all three books
npm run pdf:basic                # or a single book
npm run pdf:intermediate
npm run pdf:advanced

npm run pdf:validate             # check the PDFs against the Markdown → output/validation-report.md
npm run pdf:snapshots            # same, plus PNG previews of sample pages in build/snapshots/
```

Generated files are written to `output/`; intermediate files (book HTML, manifests, diagram cache, snapshots) go to `build/`. Re-run `npm run pdf:all` whenever the Markdown changes.

### How it works

| Step | Technology | Details |
|---|---|---|
| Markdown → HTML | [markdown-it](https://github.com/markdown-it/markdown-it) | `scripts/markdown-to-html.js` discovers the files of a level, sorts them by question number, and converts them. The text is never altered; only CSS hooks are added (section panels, Q/A cards, mistake/best-practice rows, callouts). |
| Syntax highlighting | [Shiki](https://shiki.style/) (`github-dark` theme) | Code is highlighted at build time with the same TextMate grammars as VS Code, so the PDF contains real colored text (no JavaScript at print time). JavaScript, TypeScript, JSX, JSON and HTML are supported; plain-text blocks (such as expected output) use a light panel. |
| Diagrams | [Mermaid](https://mermaid.js.org/) in Chromium | `scripts/render-diagrams.js` renders every Mermaid block to SVG with a theme matched to the book, then embeds the SVG inline, so diagrams stay vector-sharp at any zoom. A diagram that fails to render stops the build with an error. Very wide flowcharts that would print too small are automatically re-laid out (layout direction only, never their nodes, labels, edges, or colors); each case is listed in the validation report. |
| Layout and print | [Playwright](https://playwright.dev/) + Chromium | `scripts/generate-pdfs.js` assembles `templates/` and `styles/`, checks the layout (diagrams present, no clipped code or tables), and prints with `page.pdf()` (A4, 20 mm margins, running header and footer, PDF bookmarks). |
| Table of contents | pdf.js | Chromium cannot compute page numbers for a TOC, so each book is printed twice: `scripts/generate-toc.js` reads the first PDF to find where each question starts, then the final PDF is printed with those numbers and verified. |
| Cover and assembly | [pdf-lib](https://pdf-lib.js.org/) | The full-bleed cover is printed separately and merged in front of the book; page labels make the cover unnumbered and the contents page 1. |
| Fonts | Inter and JetBrains Mono ([Fontsource](https://fontsource.org/)) | Loaded from `node_modules` and embedded in the PDF; no CDN is contacted during generation. |
| Validation | pdf.js, pdf-lib | `scripts/validate-output.js` extracts the text of the finished PDFs and confirms that every heading, paragraph, list item, table cell, and code line of every Markdown file is present, that code-block and diagram counts match, that every TOC link opens the right page, that fonts are embedded, and that there are no blank pages. |

## How Each Question Is Structured

Every file follows the same template:

1. **Interview Question**: the question as an interviewer would ask it.
2. **Short Interview Answer**: a concise answer you could give in about a minute.
3. **Detailed Explanation**: the full concept, with tables and Mermaid diagrams.
4. **Code Examples**: runnable examples with explanations, expected output, common mistakes, and best-practice versions.
5. **Real-World Use Cases**: where the concept matters in production code.
6. **Common Interview Follow-Up Questions**: likely next questions, with answers.
7. **Common Mistakes and Best Practices**: pitfalls to avoid and habits to adopt.
8. **Key Takeaways**: a short summary for quick revision.

Each file ends with a **References** section linking to authoritative sources (MDN, the ECMAScript specification, v8.dev, web.dev, Node.js docs, OWASP, and others).

## Levels

### Basic (50 questions)

For beginners and anyone refreshing fundamentals. Covers what JavaScript is and how it runs, variables and types, coercion and equality, operators, control flow, functions, arrays, objects, strings, JSON, error handling, an introduction to promises, and basic DOM and events. These questions appear in almost every interview, and interviewers expect precise answers.

### Intermediate (50 questions)

For developers with working experience. Covers execution contexts, scope, hoisting, the TDZ, closures, `this` and binding, prototypes and classes, object-oriented and functional programming, promises and `async`/`await`, the event loop, browser events, storage, fetch and CORS, debouncing and throttling, modules, iterators and generators, and keyed collections. Mastering this level is typically what separates mid-level from junior candidates.

### Advanced (51 questions)

For senior and staff-level preparation. Covers engine internals (parsing, JIT tiers, hidden classes, deoptimization, garbage collection), the event loop in depth (browser and Node.js), workers and concurrency, promise and `async` internals, cancellation, race conditions, backpressure, advanced functional programming (monads, ADTs, transducers, persistent data), metaprogramming (symbols, descriptors, proxies), design patterns and SOLID, rendering and loading performance, Core Web Vitals, security (prototype pollution, XSS, CSRF), resilient integrations, observability, architecture, and testing strategy.

## Recommended Learning Order

1. **Work through `basic/` in order.** Later files build on earlier ones (for example, coercion before equality, functions before callbacks).
2. **Move to `intermediate/` in order**, especially the groups **01–09** (scope and closures), **10–25** (`this`, prototypes, classes), and **30–37** (asynchronous JavaScript).
3. **Study `advance/` by theme** if you prefer:
   - Engine and memory: 01–08
   - Event loop and concurrency: 09–17
   - Async internals and patterns: 18–25
   - Functional programming: 26–31
   - Objects and metaprogramming: 32–36
   - Design and architecture: 37–41, 49–50
   - Performance: 42–45
   - Security and reliability: 46–48
   - Testing: 51

If you have an interview soon, read every **Short Interview Answer** and **Key Takeaways** section first, then go deep on weak areas.

## How to Study

- **Answer before reading.** Read the Interview Question, answer it aloud or in writing, then compare with the Short Interview Answer.
- **Run the code.** Paste examples into the browser console or save them as `.mjs` files and run them with `node file.mjs`. Predict the output first, then check.
- **Break the examples.** Change one line (for example, `let` to `var`, or remove an `await`) and explain the new behavior.
- **Practice follow-ups.** Interviewers rarely stop at the first answer; use the follow-up section to rehearse a second and third layer of depth.
- **Review with takeaways.** Use the Key Takeaways sections for spaced repetition the days before an interview.

## Using the Diagrams

Diagrams are written in **Mermaid** and render automatically on GitHub, GitLab, in VS Code (with a Mermaid preview extension), Obsidian, and most modern Markdown viewers. If your viewer does not render them, paste the diagram into the [Mermaid Live Editor](https://mermaid.live/).

- Colors are consistent in meaning within each diagram and are explained in the **"Reading the diagram"** paragraph below it. In general, **green** marks the recommended or safe path, **red** marks problems or expensive operations, and **yellow/blue** mark the main actors or steps.
- **Sequence diagrams** show timing (who calls whom, in what order), which is especially useful for the event loop, promises, and network flows.
- Try to **redraw key diagrams from memory**. Being able to sketch the event loop or the prototype chain on a whiteboard is a strong interview signal.

## Practice Strategy

1. **Daily set:** pick 3–5 questions, answer them aloud in under two minutes each, then read the full file.
2. **Code from scratch:** re-implement core examples without looking: `debounce`, `throttle`, `Promise.all`, a promise pool, an event emitter, `deepClone`, `curry`, `compose`, a tiny reactive store.
3. **Explain trade-offs:** for every technique, be ready to say when **not** to use it.
4. **Mock interviews:** have a friend (or yourself, recorded) ask a question and two follow-ups from the file.
5. **Track weak spots:** keep a list of questions you could not answer confidently and revisit them after 1, 3, and 7 days.

## Question Count

| Level | Folder | Questions |
|---|---|---|
| Basic | `basic/` | 50 |
| Intermediate | `intermediate/` | 50 |
| Advanced | `advance/` | 51 |
| **Total** | | **151** |

## Question Index

### Basic (`basic/`, 50 questions)

| # | Question |
|---|---|
| 01 | [What Is JavaScript?](basic/01_what_is_javascript.md) |
| 02 | [JavaScript vs ECMAScript](basic/02_javascript_vs_ecmascript.md) |
| 03 | [JavaScript Engines and Runtime Environments](basic/03_javascript_engines_and_runtime_environments.md) |
| 04 | [How Does JavaScript Execute Code?](basic/04_how_javascript_executes_code.md) |
| 05 | [JavaScript in Browsers vs Node.js](basic/05_javascript_in_browsers_vs_nodejs.md) |
| 06 | [Strict Mode](basic/06_strict_mode.md) |
| 07 | [Statements vs Expressions](basic/07_statements_vs_expressions.md) |
| 08 | [Comments and Semicolons (Automatic Semicolon Insertion)](basic/08_comments_and_semicolons.md) |
| 09 | [`var` vs `let` vs `const`](basic/09_let_const_var.md) |
| 10 | [Primitive and Reference Types](basic/10_primitive_and_reference_types.md) |
| 11 | [Dynamic Typing](basic/11_dynamic_typing.md) |
| 12 | [Type Coercion (Implicit Type Conversion)](basic/12_type_coercion.md) |
| 13 | [Explicit Type Conversion](basic/13_explicit_type_conversion.md) |
| 14 | [The `typeof` Operator](basic/14_typeof_operator.md) |
| 15 | [`null` vs `undefined`](basic/15_null_vs_undefined.md) |
| 16 | [What Is `NaN`?](basic/16_nan.md) |
| 17 | [Truthy and Falsy Values](basic/17_truthy_and_falsy_values.md) |
| 18 | [Equality — `==` vs `===`](basic/18_loose_vs_strict_equality.md) |
| 19 | [Arithmetic Operators and Number Precision](basic/19_arithmetic_operators.md) |
| 20 | [Comparison Operators](basic/20_comparison_operators.md) |
| 21 | [Logical Operators (`&&`, `||`, `!`) and Short-Circuit Evaluation](basic/21_logical_operators.md) |
| 22 | [Nullish Coalescing Operator (`??`)](basic/22_nullish_coalescing_operator.md) |
| 23 | [Optional Chaining (`?.`)](basic/23_optional_chaining.md) |
| 24 | [The Ternary (Conditional) Operator](basic/24_ternary_operator.md) |
| 25 | [`if...else` and `switch` Statements](basic/25_if_else_and_switch.md) |
| 26 | [Loops in JavaScript](basic/26_loops.md) |
| 27 | [`break` and `continue`](basic/27_break_and_continue.md) |
| 28 | [Function Declarations vs Function Expressions](basic/28_function_declarations_vs_expressions.md) |
| 29 | [Arrow Functions](basic/29_arrow_functions.md) |
| 30 | [Parameters, Arguments, and Return Values](basic/30_parameters_arguments_and_return_values.md) |
| 31 | [Default Parameters](basic/31_default_parameters.md) |
| 32 | [Rest Parameters and Spread Syntax](basic/32_rest_parameters_and_spread_syntax.md) |
| 33 | [Callback Functions](basic/33_callback_functions.md) |
| 34 | [Higher-Order Functions (Introduction)](basic/34_higher_order_functions_introduction.md) |
| 35 | [Creating and Accessing Arrays](basic/35_creating_and_accessing_arrays.md) |
| 36 | [Common Array Methods](basic/36_common_array_methods.md) |
| 37 | [`map`, `filter`, and `reduce`](basic/37_map_filter_reduce.md) |
| 38 | [Creating Objects and Accessing Properties](basic/38_creating_objects_and_accessing_properties.md) |
| 39 | [Object Methods and Shorthand Syntax](basic/39_object_methods_and_shorthand_syntax.md) |
| 40 | [Destructuring Assignment](basic/40_destructuring.md) |
| 41 | [Copying Objects and Arrays — Shallow Copy vs Deep Copy](basic/41_shallow_copy_vs_deep_copy.md) |
| 42 | [`Object.keys`, `Object.values`, and `Object.entries`](basic/42_object_keys_values_entries.md) |
| 43 | [`Object.assign`](basic/43_object_assign.md) |
| 44 | [Template Literals](basic/44_template_literals.md) |
| 45 | [Common String Methods](basic/45_string_methods.md) |
| 46 | [Working with JSON](basic/46_json.md) |
| 47 | [Error Handling with `try`, `catch`, and `finally`](basic/47_error_handling_try_catch_finally.md) |
| 48 | [Introduction to Promises](basic/48_introduction_to_promises.md) |
| 49 | [Basic DOM Manipulation](basic/49_basic_dom_manipulation.md) |
| 50 | [Events and Event Listeners](basic/50_events_and_event_listeners.md) |

### Intermediate (`intermediate/`, 50 questions)

| # | Question |
|---|---|
| 01 | [Execution Context (Global and Function)](intermediate/01_execution_context.md) |
| 02 | [Lexical Environment and the Scope Chain](intermediate/02_lexical_environment_and_scope_chain.md) |
| 03 | [Lexical Scope, Block Scope, and Function Scope](intermediate/03_block_scope_vs_function_scope.md) |
| 04 | [Hoisting](intermediate/04_hoisting.md) |
| 05 | [The Temporal Dead Zone (TDZ)](intermediate/05_temporal_dead_zone.md) |
| 06 | [Closures](intermediate/06_closures.md) |
| 07 | [Practical Use Cases of Closures](intermediate/07_closures_practical_use_cases.md) |
| 08 | [Variable Shadowing](intermediate/08_variable_shadowing.md) |
| 09 | [Garbage Collection Basics](intermediate/09_garbage_collection_basics.md) |
| 10 | [How `this` Works — The Binding Rules](intermediate/10_this_keyword_binding_rules.md) |
| 11 | [`this` in Arrow Functions vs Regular Functions](intermediate/11_this_in_arrow_functions.md) |
| 12 | [`call`, `apply`, and `bind`](intermediate/12_call_apply_bind.md) |
| 13 | [Currying and Partial Application](intermediate/13_currying_and_partial_application.md) |
| 14 | [Immediately Invoked Function Expressions (IIFE)](intermediate/14_iife.md) |
| 15 | [Pure vs Impure Functions and Side Effects](intermediate/15_pure_functions_and_side_effects.md) |
| 16 | [First-Class Functions and Higher-Order Functions](intermediate/16_first_class_and_higher_order_functions.md) |
| 17 | [Memoization](intermediate/17_memoization.md) |
| 18 | [Prototypes and the Prototype Chain](intermediate/18_prototypes_and_prototype_chain.md) |
| 19 | [`__proto__` vs `prototype`](intermediate/19_proto_vs_prototype.md) |
| 20 | [Constructor Functions and the `new` Keyword](intermediate/20_constructor_functions_and_new_keyword.md) |
| 21 | [JavaScript Classes](intermediate/21_es6_classes.md) |
| 22 | [Inheritance with `extends` and `super`](intermediate/22_inheritance_extends_and_super.md) |
| 23 | [Encapsulation, Abstraction, and Polymorphism in JavaScript](intermediate/23_encapsulation_abstraction_polymorphism.md) |
| 24 | [Static Methods, Getters, and Setters](intermediate/24_static_methods_getters_and_setters.md) |
| 25 | [Composition vs Inheritance](intermediate/25_composition_vs_inheritance.md) |
| 26 | [Functional Programming Principles in JavaScript](intermediate/26_functional_programming_principles.md) |
| 27 | [Immutability and Avoiding Mutation](intermediate/27_immutability_and_avoiding_mutation.md) |
| 28 | [Function Composition](intermediate/28_function_composition.md) |
| 29 | [Declarative vs Imperative Programming](intermediate/29_declarative_vs_imperative_programming.md) |
| 30 | [Synchronous vs Asynchronous Execution](intermediate/30_synchronous_vs_asynchronous_execution.md) |
| 31 | [Callbacks and Callback Hell](intermediate/31_callbacks_and_callback_hell.md) |
| 32 | [Promise States, Chaining, and Microtask Scheduling](intermediate/32_promise_states_and_chaining.md) |
| 33 | [Promise Error Handling](intermediate/33_promise_error_handling.md) |
| 34 | [`async` / `await`](intermediate/34_async_await.md) |
| 35 | [Promise Combinators: `all`, `allSettled`, `race`, and `any`](intermediate/35_promise_combinators.md) |
| 36 | [Sequential vs Parallel Async Execution](intermediate/36_sequential_vs_parallel_async_execution.md) |
| 37 | [Event Loop Fundamentals](intermediate/37_event_loop_fundamentals.md) |
| 38 | [Event Propagation: Bubbling and Capturing](intermediate/38_event_propagation_bubbling_and_capturing.md) |
| 39 | [Event Delegation](intermediate/39_event_delegation.md) |
| 40 | [`preventDefault()` vs `stopPropagation()`](intermediate/40_preventdefault_vs_stoppropagation.md) |
| 41 | [Browser Storage: `localStorage`, `sessionStorage`, and Cookies](intermediate/41_browser_storage_localstorage_sessionstorage_cookies.md) |
| 42 | [The Fetch API and HTTP Requests](intermediate/42_fetch_api_and_http_requests.md) |
| 43 | [CORS Fundamentals](intermediate/43_cors_fundamentals.md) |
| 44 | [Debouncing and Throttling](intermediate/44_debouncing_and_throttling.md) |
| 45 | [ES Modules: Named vs Default Exports](intermediate/45_es_modules_named_vs_default_exports.md) |
| 46 | [CommonJS vs ES Modules](intermediate/46_commonjs_vs_es_modules.md) |
| 47 | [Dynamic Imports](intermediate/47_dynamic_imports.md) |
| 48 | [Iterators and Generators](intermediate/48_iterators_and_generators.md) |
| 49 | [`Map`, `Set`, `WeakMap`, and `WeakSet`](intermediate/49_map_set_weakmap_weakset.md) |
| 50 | [`setTimeout` and `setInterval`](intermediate/50_settimeout_and_setinterval.md) |

### Advanced (`advance/`, 51 questions)

| # | Question |
|---|---|
| 01 | [The JavaScript Engine Compilation Pipeline](advance/01_javascript_engine_pipeline.md) |
| 02 | [Parsing and the Abstract Syntax Tree (AST)](advance/02_parsing_and_ast.md) |
| 03 | [JIT Compilation, Ignition, and TurboFan](advance/03_jit_compilation_ignition_and_turbofan.md) |
| 04 | [Hidden Classes and Inline Caching](advance/04_hidden_classes_and_inline_caching.md) |
| 05 | [Deoptimization](advance/05_deoptimization.md) |
| 06 | [Stack vs Heap and Call Stack Internals](advance/06_stack_vs_heap_and_call_stack_internals.md) |
| 07 | [Garbage Collection Algorithms](advance/07_garbage_collection_algorithms.md) |
| 08 | [Memory Leaks: Detection and Prevention](advance/08_memory_leaks_detection_and_prevention.md) |
| 09 | [Event Loop Internals](advance/09_event_loop_internals.md) |
| 10 | [Microtasks vs Macrotasks](advance/10_microtasks_vs_macrotasks.md) |
| 11 | [The Rendering Pipeline and the Event Loop](advance/11_rendering_and_event_loop.md) |
| 12 | [`setTimeout` Execution Behavior in Depth](advance/12_settimeout_execution_behavior.md) |
| 13 | [`queueMicrotask` and `MutationObserver`](advance/13_queuemicrotask_and_mutationobserver.md) |
| 14 | [Microtask Starvation](advance/14_microtask_starvation.md) |
| 15 | [The Node.js Event Loop Phases and libuv](advance/15_nodejs_event_loop_phases_and_libuv.md) |
| 16 | [Web Workers and Worker Threads](advance/16_web_workers_and_worker_threads.md) |
| 17 | [Concurrency vs Parallelism in JavaScript](advance/17_concurrency_vs_parallelism.md) |
| 18 | [Implementing a Promise and the Resolution Procedure](advance/18_promise_implementation_and_resolution_procedure.md) |
| 19 | [`async`/`await` Internals](advance/19_async_await_internals.md) |
| 20 | [Async Iterators and Async Generators](advance/20_async_iterators_and_generators.md) |
| 21 | [`AbortController` and Cancellation](advance/21_abortcontroller_and_cancellation.md) |
| 22 | [Race Conditions in Asynchronous Code](advance/22_race_conditions_in_async_code.md) |
| 23 | [Promise Concurrency Limits](advance/23_promise_concurrency_limits.md) |
| 24 | [Backpressure](advance/24_backpressure.md) |
| 25 | [Error Propagation in Asynchronous Systems](advance/25_error_propagation_in_async_systems.md) |
| 26 | [Referential Transparency and Functional Programming Trade-offs](advance/26_referential_transparency_and_fp_tradeoffs.md) |
| 27 | [Function Composition in Depth](advance/27_function_composition_in_depth.md) |
| 28 | [Functors, Monads, `Maybe`, and `Either`](advance/28_functors_monads_maybe_either.md) |
| 29 | [Functional Error Handling and Algebraic Data Types](advance/29_functional_error_handling_and_adts.md) |
| 30 | [Immutable and Persistent Data Structures](advance/30_immutable_data_structures.md) |
| 31 | [Transducers](advance/31_transducers.md) |
| 32 | [Prototype Delegation and Class Internals](advance/32_prototype_delegation_and_class_internals.md) |
| 33 | [Private Fields and Encapsulation Internals](advance/33_private_fields_and_encapsulation.md) |
| 34 | [Symbols and Well-Known Symbols](advance/34_symbols.md) |
| 35 | [Property Descriptors and Object Integrity](advance/35_property_descriptors.md) |
| 36 | [`Proxy` and `Reflect` Metaprogramming](advance/36_proxy_and_reflect_metaprogramming.md) |
| 37 | [Dependency Injection and Mocking](advance/37_dependency_injection_and_mocking.md) |
| 38 | [SOLID Principles in JavaScript](advance/38_solid_principles.md) |
| 39 | [Factory and Singleton Patterns](advance/39_factory_and_singleton_patterns.md) |
| 40 | [Observer and Strategy Patterns](advance/40_observer_and_strategy_patterns.md) |
| 41 | [Decorator and Adapter Patterns](advance/41_decorator_and_adapter_patterns.md) |
| 42 | [Reflow, Repaint, and Efficient DOM Manipulation](advance/42_reflow_repaint_efficient_dom.md) |
| 43 | [Code Splitting, Lazy Loading, and Tree Shaking](advance/43_code_splitting_lazy_loading_tree_shaking.md) |
| 44 | [Performance Profiling and Core Web Vitals](advance/44_performance_profiling_and_web_vitals.md) |
| 45 | [Handling Large Data, Efficient Data Structures, and Memoization Trade-offs](advance/45_large_data_and_efficient_data_structures.md) |
| 46 | [Prototype Pollution](advance/46_prototype_pollution.md) |
| 47 | [XSS, CSRF, and Secure Input Handling](advance/47_xss_csrf_secure_input.md) |
| 48 | [Resilient API Integrations](advance/48_resilient_api_integrations.md) |
| 49 | [Error Handling Architecture and Observability](advance/49_error_handling_architecture_and_observability.md) |
| 50 | [Architecting Large JavaScript Applications](advance/50_javascript_architecture.md) |
| 51 | [Testing Strategies for JavaScript Applications](advance/51_testing_strategies.md) |

## Resources

- [MDN Web Docs: JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript): the primary reference for language features and Web APIs.
- [ECMAScript Language Specification](https://tc39.es/ecma262/): the official specification.
- [JavaScript.info](https://javascript.info/): a thorough modern tutorial.
- [V8 blog](https://v8.dev/blog): engine internals and performance.
- [web.dev](https://web.dev/): web performance, Core Web Vitals, and best practices.
- [Node.js documentation](https://nodejs.org/docs/latest/api/): runtime APIs and guides.
- [TC39 proposals](https://github.com/tc39/proposals): upcoming language features.
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/): web security guidance.
- [You Don't Know JS Yet (book series)](https://github.com/getify/You-Dont-Know-JS): deep dives into core mechanisms.
- [Patterns.dev](https://www.patterns.dev/): design and rendering patterns for modern JavaScript.

> **Note on runtime versions:** examples target modern JavaScript (ES2022+) and current LTS versions of Node.js. A few newer APIs (such as `Object.groupBy`, `Array.fromAsync`, iterator helpers, `scheduler.yield`, and decorators) require recent runtimes or a build step; the relevant files point this out.
