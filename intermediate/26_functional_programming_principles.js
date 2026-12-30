const orders = [
  { id: 1, customer: "Ada", total: 120, status: "paid" },
  { id: 2, customer: "Bob", total: 40, status: "pending" },
  { id: 3, customer: "Ada", total: 80, status: "paid" },
];

// Imperative styie
const totalPaidByCustomer = {};
for (let i = 0; i < orders.length; i++) {
  const order = orders[i];

  if (order.status === "paid") {
    if (!totalPaidByCustomer[order.customer]) {
      totalPaidByCustomer[order.customer] = 0;
    }
    totalPaidByCustomer[order.customer] += order.total;
  }
}

// console.log(totalPaidByCustomer);

// Functional style | Declarative style
const totalPaidByCustomerDeclarative = orders
  .filter((order) => order.status === "paid")
  .reduce((total, { customer, total: amount }) => {
    if (!total[customer]) total[customer] = 0;

    return {
      ...total,
      [customer]: total[customer] + amount,
    };
  }, {});

// console.log(totalPaidByCustomerDeclarative);

// function composition / pipe

const pipe =
  (...args) =>
  (input) =>
    args.reduce((res, fn) => {
      return fn(res);
    }, input);

const trim = (str) => str.trim();
const toLower = (str) => str.toLowerCase();
const collapseSpaces = (str) => str.replace(/\s+/g, " ");
const toSlug = (str) => str.replaceAll(" ", "_");

const slugify = pipe(trim, toLower, collapseSpaces, toSlug);

// console.log(slugify("   Hello World   "));

// Immutable update
const state = {
  user: { name: "Ada", preferences: { theme: "light" } },
  todos: [{ id: 1, done: false }],
};

function toggleTodo(currentState, todoId) {
  return {
    ...currentState,
    todos: currentState.todos.map((todo) => {
      if (todo.id === todoId) {
        return {
          ...todo,
          done: !todo.done,
        };
      }
      return todo;
    }),
  };
}

const newState = toggleTodo(state, 1);
// console.log(newState);
// console.log(state);
// console.log(newState.user === state.user);
// console.log(newState.todos === state.todos);

const deepFreeze = (obj, seen = new WeakSet()) => {
  if (
    obj &&
    (typeof obj === "object" || typeof obj === "function") &&
    !Object.isFrozen(obj) &&
    !seen.has(obj)
  ) {
    Object.freeze(obj);
    seen.add(obj);
    for (const key of Reflect.ownKeys(obj)) {
      deepFreeze(obj[key]);
    }
  }
  return obj;
};

// const frozenApi = deepFreeze({ api: { url: "https://api.com", retries: 3 }, key: "123456" });

// try {
//   frozenApi.key = "000";
//   // frozenApi.api.url = "https://new-api.com";
// } catch (e) {
//   console.log(e.name, e.message);
// }

function composeMiddleware(...middlewares) {
  return (context) => {
    const dispatch = (index) => {
      console.log(index);
      const middleware = middlewares[index];
      return middleware(context, () => dispatch(index + 1));
    };

    return dispatch(0);
  };
}

const logger = (ctx, next) => {
  ctx.logs.push("Logger started");
  next();
  ctx.logs.push("Logger ended");
};

const auth = (ctx, next) => {
  ctx.logs.push("Auth");
  if (ctx.user) {
    next();
  }
};

const handler = (ctx, next) => {
  ctx.logs.push("Handler");
};

const ctx = { user: "Simon", logs: [] };
composeMiddleware(logger, auth, handler)(ctx);

// console.log(ctx.logs); // [ 'Logger started', 'Auth', 'Handler', 'Logger ended' ]
