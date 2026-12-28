// class User {
//   // Statis belongs to the class itself
//   static count = 0;
//   static age = 30;

//   name = "John";
//   #email = "john@gmail.com";

//   constructor(name, email) {
//     this.name = name;
//     this.email = email;
//     User.count++;
//   }

//   printInfo() {
//     return this.#userInfo();
//   }

//   #userInfo() {
//     return `${this.name} - ${this.email}`;
//   }

//   get email() {
//     return this.#email;
//   }

//   set email(value) {
//     this.#email = value;
//   }

//   static isUser(user) {
//     return user instanceof User;
//   }
// }

// const u = new User();
// console.log(u.email);

class Model {
  static tableName = "models";

  static create(data) {
    return new this(data);
  }

  constructor(data = {}) {
    Object.assign(this, data);
  }
}

class Product extends Model {
  static tableName = "products";
}

// const p = Product.create({ name: "T-Shirt XCL Black", price: 12 });
// console.log(Product.tableName);

// Encapculation
class Thermostat {
  #targetCelsius = 20;
  static MIN = 5;
  static MAX = 30;

  get target() {
    return this.#targetCelsius;
  }

  set target(value) {
    if (typeof value !== "number" || Number.isNaN(value)) {
      throw new TypeError("Value must be a number");
    }
    this.#targetCelsius = Math.min(Thermostat.MAX, Math.max(Thermostat.MIN, value));
  }
}

// const thermo = new Thermostat();
// console.log(thermo.target);
// thermo.target = 50;
// console.log(thermo.target);
// console.log(Object.keys(thermo));
// console.log(Object.hasOwn(thermo, "target"));
