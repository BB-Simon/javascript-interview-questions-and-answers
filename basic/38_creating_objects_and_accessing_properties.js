const user = {
  name: "John",
  age: 30,
  email: "john@example.com",
  address: undefined,

  logInfo() {
    console.log(this.name, this.age, this.email);
  },

  printInfo: () => {
    console.log(`In Arrow fn: ${(this.name, this.age, this.email)}`);
  },
};

// console.log("name" in user); // true
// console.log("toString" in user); // true
// console.log(user.hasOwnProperty("name")); // true
// console.log(Object.hasOwn(user, "name")); // true
// console.log(user.hasOwnProperty("toString")); // false
// console.log(Object.hasOwn(user, "toString")); // false
// console.log(user?.address); // undefined

// const fn = user.logInfo;
// fn(); // undefined undefined undefined

// Bind the this
const fn = user.logInfo.bind(user);
// fn(); // works fine

// setTimeout(user.logInfo, 0); // undeined
// setTimeout(user.logInfo.bind(user), 0); // works
// setTimeout(() => user.logInfo(), 0); // works

// const fn = user.printInfo;
// fn(); // In Arrow fn: undefined undefined undefined

const response = { data: null };
const { data = [] } = response.data ?? {};
// console.log(data); // null

// const name = "Simon";
// const [s, ...rest] = name;
// console.log(s, rest); // S

// const myMap = new Map();
// myMap.set("name", "Simon");
// myMap.set("age", 30);
// myMap.set("email", "simon@gmail.com");

// const [name, ...rest] = myMap;
// console.log(myMap); // undefined undefined undefined
// console.log(name, rest); // undefined undefined undefined

// const user2 = user;
// const user3 = structuredClone(user);
// console.log(user2 === user);
// console.log(user3 === user);
const user2 = {
  address: {
    home: { street: "123 Main St" },
    offic: { street: "456 Main St" },
  },
};

const user3 = Object.assign({}, user, user2);
user3.address.home.street = "789 Main St";
user3.name = "Updated";
console.log(user);
console.log(user2);
console.log(user3);
console.log(user3 === user);
console.log(user3 === user2);
