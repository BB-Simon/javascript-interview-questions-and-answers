// function addTax(price, tax) {
//   return price * (1 + tax);
// }
// console.log(addTax(100, 0.2));

// let taxRate = 0.2;
// function addTax2(price) {
//   return price * (1 + taxRate);
// }
// console.log(addTax2(100));
// taxRate = 0.3;
// console.log(addTax2(100));

// Impure
function addItemImpure(cart, item) {
  cart.push(item);
  return cart;
}

// Pure
function addItemPure(cart, item) {
  return [...cart, item];
}

let original = ["apple", "banana"];
// console.log(addItemImpure(original, "orange"));
// console.log(original);

// console.log(addItemPure(original, "orange"));
// console.log(original);

// Impure, depends on external state Date
// const isCouponValidImpure = (coupon) => {
//   return Date.now() < coupon.expiresAt;
// };

// // Pure, depends only on input
// const isCouponValid = (coupon, now) => {
//   console.log(now, coupon.expiresAt);
//   return now < coupon.expiresAt;
// };

// const coupon = {
//   code: "SK2026",
//   expiresAt: Date.parse("2026-12-28T00:00:00Z"),
// };

// console.log(isCouponValid(coupon, Date.now()));
// console.log(isCouponValid(coupon, Date.parse("2026-12-31T00:00:00Z")));

// Imperative shell and seperate pure function
function calculateInvoice(items, { taxRate, discount = 0 }) {
  const subtotal = items.reduce((acc, item) => acc + item.price * item.qty, 0);
  const discounted = subtotal * (1 - discount);
  const tax = discounted * taxRate;

  return {
    subtotal,
    tax: Math.round(tax * 100) / 100,
    total: Math.round((discounted + tax) * 100) / 100,
  };
}

const handleCheckout = async (req, db, logger) => {
  // get items from db
  const items = db.getItems(req.userId); // I/O effect
  // calcualte invice
  const invoice = calculateInvoice(items, { taxRate: 0.2 }); // pure
  // save invoce into db
  await db.saveInvoice(req.userId, invoice); // I/O effect
  // log invoice . logger effect
  logger.info("invoice created and saved into db", { userId: req.userId });
  // return invoice;
  return invoice;
};

const req = {
  userId: 1,
};

const db = {
  items: [
    { id: 1, price: 10, qty: 3 },
    { id: 2, price: 20, qty: 1 },
  ],
  getItems(userId) {
    return this.items.filter((item) => item.id === userId);
  },
  saveInvoice(userId, invoice) {
    console.log("invoice saved into db", { userId, invoice });
  },
};

const logger = {
  info(msg, data) {
    console.log("[INFO]", msg, data);
  },
};

// const invoice = await handleCheckout(req, db, logger);
// console.log(invoice);

// const calculatedInvoice = calculateInvoice([db.items[0]], { taxRate: 0.2 });
// console.log(calculatedInvoice);

// Pure function help memoization

const memoize = (fn) => {
  const cache = new Map();
  return (n) => {
    if (!cache.has(n)) cache.set(n, fn(n));
    return cache.get(n);
  };
};

const sqr = (n) => {
  for (let i = 0; i < 1e6; i++);
  return n * n;
};
// const memoizedSqr = memoize(sqr);

// console.log(memoizedSqr(12));
// console.log(memoizedSqr(12));
// console.log(memoizedSqr(10));

// Retry decorator

function withRetry(fn, { attempts = 3, delay = 100 } = {}) {
  return async (...args) => {
    let lastError;

    for (let i = 0; i < attempts; i++) {
      try {
        return await fn.apply(this, args);
        // return "data after retry";
      } catch (error) {
        lastError = error;
        console.log(`Attemp: ${i} - ${error.message}`);
        if (i < attempts) {
          await new Promise((resolve) => setTimeout(resolve, delay * i));
          console.log(`Waiting ${delay * i}ms...`);
        }
      }
    }

    if (lastError) console.log(`Request failed after ${attempts} attempts: ${lastError.message}`);
  };
}

let calls = 0;
// function getData() {
//   calls++;
//   if (calls < 2) throw new Error("Server error");
//   return "data";
// }

// const getDataWithRetry = withRetry(getData);
// console.log(await getDataWithRetry());

// returning a functions

const requiredPermission =
  (permission) =>
  (handler) =>
  (user, ...args) => {
    if (!user.permissions.includes(permission)) {
      throw new Error(`Missing permission: ${permission}`);
    }

    return handler(user, ...args);
  };

const deleteProject = (user, projectId) => {
  console.log(`Project ${projectId} deleted by ${user.name}`);
};

const deleteWithPermission = requiredPermission("delete:project");
const deleteProjectWithPermission = deleteWithPermission(deleteProject);
// console.log(
//   deleteProjectWithPermission(
//     {
//       name: "John",
//       permissions: ["read:project"],
//     },
//     20,
//   ),
// );
// console.log(
//   deleteProjectWithPermission(
//     {
//       name: "Simon",
//       permissions: ["delete:project"],
//     },
//     20,
//   ),
// );

// Function composition
const add = (x) => x + 5;
const multiply = (x) => x * 2;
const substract = (x) => x - 3;

// const result = substract(multiply(add(10)));
// console.log(result);

const compose = (...fns) => {
  return (value) => {
    return fns.reduceRight((acc, fn) => fn(acc), value);
  };
};

// const result2 = compose(substract, multiply, add);

// console.log(result2(10));

const fibSlow = (n) => {
  return n < 2 ? n : fibSlow(n - 1) + fibSlow(n - 2);
};

// const fib = memoize((n) => (n < 2 ? n : fib(n - 1) + fib(n - 2)));
// console.log(fib(50));

const memoizeWith = (fn, keyResolver = (...args) => JSON.stringify(args)) => {
  const cache = new Map();
  return function (...args) {
    const key = keyResolver(...args);
    if (!cache.has(key)) {
      cache.set(key, fn.apply(this, args));
    }

    return cache.get(key);
  };
};

const makeKey = (...args) => {
  if (Array.isArray(args) && args.length) {
    return args.join("_");
  }
  return args;
};
const shippingCost = memoizeWith((wieghtKg, country, express) => {
  console.log("Computing...");
  const base = country === "USA" ? 5 : 15;

  return base + wieghtKg * 2 + (express ? 10 : 0);
}, makeKey);

console.log(shippingCost(10, "USA", false));
console.log(shippingCost(10, "DE", false));
console.log(shippingCost(10, "USA", false));
