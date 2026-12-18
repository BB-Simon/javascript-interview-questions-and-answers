const order = { customer: {} };

// console.log(order.customer && order.customer.name); // null
// console.log(order.customer?.name); // undefined

const config = { retries: 0, count: 0, title: "", cache: null };

config.count ??= 3;
config.retries ||= 3;
config.title ||= "Default title";
config.cache ??= new Map();

// console.log(config);

const count = 0;
// console.log(count && "Hello"); // Hello

const name = null;
const fallback = "";

// const result = (name || fallback) ?? "Default";
const result = (name && fallback) ?? "Default";
console.log(result);
