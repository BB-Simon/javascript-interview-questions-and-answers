const animal = {
  eats: true,
  describe() {
    console.log(`${this.name} eats: ${this.eats}`);
  },
};

// const rabbit = Object.create(null);
// const rabbit = Object.create({});
const rabbit = Object.create(animal);
// const rabbit = {};
// Object.setPrototypeOf(rabbit, animal);
rabbit.name = "White Rabbit";
// rabbit.describe();
// rabbit.eats = false;
// delete rabbit.eats;

// console.log(animal);
// console.log(rabbit);

// console.log(Object.getPrototypeOf(rabbit) === animal); // true

const createUserWithOwnMethods = (name) => {
  return {
    name,
    greet() {
      console.log(`Hello ${this.name}`);
    },
  };
};

const userMethods = {
  greet() {
    console.log(`Hello ${this.name}`);
  },
};

const createUserWithPrototypeMethods = (name) => {
  // const user = {};
  // Object.setPrototypeOf(user, userMethods);

  const user = Object.create(userMethods);
  user.name = name;
  return user;
};

const u1 = createUserWithOwnMethods("John");
const u2 = createUserWithOwnMethods("Jane");
const u3 = createUserWithPrototypeMethods("John");
const u4 = createUserWithPrototypeMethods("Jane");

// console.log(u3.name === u4.name);
// console.log(u3.greet === u4.greet);
// console.log(u3 === u4);
// console.log(Object.getPrototypeOf(u3));

// console.log(u1.name === u2.name);
// console.log(u1.greet === u2.greet);
// console.log(u1 === u2);

const date = new Date();
const fn = function () {};
// const fn = () => {};

// console.log(fn.prototype);

// console.log(Date.prototype);
// console.log(Object.getPrototypeOf(date));
// console.log(Object.prototype);
// console.log(Object.getPrototypeOf(fn));
// console.log(Function.prototype);

// const value = {
//   id: 5,
//   name: "Jhon",
//   greet(message) {
//     return {
//       message,
//       name: this.name,
//     };
//   },
//   toJSON(key) {
//     return {
//       id: this.id,
//       key,
//       extra: 9,
//     };
//   },
// };

// console.log(value);
// // console.log();
// console.log(JSON.stringify(value, ["id", "name", "message"]));

// function User(name) {
//   this.name = name;
// }

// const user = new User("Jane");

// console.log(user.__proto__ === User.prototype);
// console.log(User.prototype);
// console.log(User.__proto__ == User.prototype);
// console.log(User.__proto__ == Function.prototype);
// console.log(user.prototype);

function User(x, y) {
  this.x = x;
  this.y = y;
}

User.prototype.greet = function () {
  console.log("Hello");
};

// const u = new User("Simon", "Doe");
// console.log(Object.hasOwn(u, "greet"));

function myNew(Costructor, ...args) {
  // 1 and 2 create empty object and link it to prototype

  const obj = Object.create(Costructor.prototype);

  // 3 call constructor with this bound
  const result = Costructor.apply(obj, args);

  // 4 return result if it is an object

  const isObj =
    (typeof result !== null && typeof result === "object") || typeof result === "function";

  return isObj ? result : obj;
}

// const u = myNew(User, "Simon", "Doe");
// console.log(u);
// console.log(Object.hasOwn(u, "greet"));
// console.log(u.__proto__ === User.prototype);

const u = {
  name: "Jane",
  describe() {
    console.log(this.name);
    return {
      name: this.name,
      age: 23,
    };
  },
};

console.log(Object.hasOwn(u, "describe"));
console.log(JSON.stringify(u, ["age"]));
