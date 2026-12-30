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

class Shape {
  erea() {
    throw new Error("Not implemented");
  }

  describe() {
    return `${this?.constructor?.name} with erea ${this.erea().toFixed(2)}`;
  }
}

// const s = new Shap();
// console.log(s.describe());
// console.log(s.erea());

class Circle extends Shape {
  constructor(radius) {
    super();
    this.radius = radius;
  }
  erea() {
    return Math.PI * this.radius ** 2;
  }
}

class Squire extends Shape {
  constructor(width, height) {
    super();
    this.width = width;
    this.height = height;
  }

  erea() {
    return this.width * this.height;
  }
}

// const shapes = [new Circle(2), new Squire(2, 3)];
// for (const shape of shapes) {
//   console.log(shape.describe());
//   console.log(shape.erea());
// }

const emailNotifire = {
  send(user, message) {
    return `Emal to ${user.email} : ${message}`;
  },
};

class SmsNotifire {
  send(user, message) {
    return `SMS to ${user.phone} : ${message}`;
  }
}

const slackNotifire = {
  send(user, message) {
    return `Slack DM to @${user.handle}: ${message}`;
  },
};

function notifyAll(notifires, user, message) {
  return notifires.map((notify) => notify.send(user, message));
}

// console.log(
//   notifyAll(
//     [emailNotifire, new SmsNotifire(), slackNotifire],
//     { email: "test@test.com", phone: "123456789", handle: "test" },
//     "Hello",
//   ),
// );

class Money {
  static CURRENCIES = ["USD", "EUR", "EGP"];

  constructor(cents, currency) {
    if (!Money.CURRENCIES.includes(currency)) {
      throw new RangeError("Unsuppoerted currency: ", currency);
    }

    this.cents = cents;
    this.currency = currency;
  }

  static fromDecimal(amount, currency) {
    return new Money(Math.round(amount * 100), currency);
  }

  static zero(currency) {
    return new Money(0, currency);
  }

  add(other) {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }

  toString() {
    console.log("toString() is called");
    return `${(this.cents / 100).toFixed(2)} ${this.currency}`;
  }
}

// let total = Money.fromDecimal(0.2, "USD");
// console.log(String(total));
// total = total.add(Money.fromDecimal(0.1, "USD"));
// console.log(String(total));
// console.log(Money.zero("USD").toString());

class Plugin {
  static registry = new Map();
  static register(name) {
    Plugin.registry.set(name, this); // `this` = the class that called register
    return this;
  }

  static create(name, options) {
    const PluginClass = Plugin.registry.get(name);
    if (!PluginClass) throw new Error("Unknown plugin: " + name);

    return new PluginClass(options);
  }

  constructor(options) {
    this.options = options;
  }
}

class MarkdownPlugin extends Plugin {}
class HTMLPlugin extends Plugin {}

MarkdownPlugin.register("markdown");
HTMLPlugin.register("html");

// const markdownPlugin = Plugin.create("markdown", { x: 1 });

// console.log(markdownPlugin);

class Character {
  constructor(name, health, power) {
    this.name = name;
    this.health = health;
    this.power = power;
  }
}

class Warrior extends Character {
  fight() {
    return `${this.name} swings a sward`;
  }
}

class Mage extends Character {
  cast() {
    return `${this.name} casts a spell`;
  }
}

class Paladin extends Warrior {
  cast() {
    return `${this.name} casts a fireball, and ${this.health} with ${this.power} power`;
  }
}

// console.log(new Paladin("Jhon", "good", 100).cast());

const canFight = (state) => ({
  fight: () => `${state.name} swings a sward`,
});

const canCast = (state) => ({
  cast: (spell = "fireball") => {
    if (state.mana < 10) return `${state.name} is out of mana`;
    state.mana -= 10;
    return `${state.name} casts ${spell} (mana left: ${state.mana})`;
  },
});

const canHeal = (state) => ({
  heal: (amount) => {
    state.health = Math.min(100, state.health + amount);

    return `${state.name} heals to ${state.health}`;
  },
});

function createPaladin(name) {
  const state = { name, health: 80, mana: 20 };

  return Object.freeze({
    ...canFight(state),
    ...canCast(state),
    ...canHeal(state),
    get status() {
      return { ...state };
    },
  });
}

// const paladin = createPaladin("Jhon");
// console.log(paladin.status);
// console.log(paladin.fight());
// console.log(paladin.cast());
// console.log(paladin.cast("iceball"));
// console.log(paladin.heal(20));

class OrderService {
  constructor({ orderRepository, paymentGateway, notifire }) {
    this.orderRepository = orderRepository;
    this.paymentGateway = paymentGateway;
    this.notifire = notifire;
  }

  async placeOrder(order) {
    const payment = await this.paymentGateway.charge(order.totalCents);
    const saved = await this.orderRepository.save({ ...order, paymentId: payment.id });

    await this.notifire.send(order.customerEmail, `Order: ${saved.id} confirmed`);
    return saved;
  }
}

const fakeDeps = {
  orderRepository: { save: async (order) => ({ ...order, id: "ord_1" }) },
  paymentGateway: { charge: async () => ({ id: "pay_1" }) },
  notifire: { send: async (to, msg) => console.log(`Notify ${to}: ${msg}`) },
};

// new OrderService(fakeDeps)
//   .placeOrder({ totalCents: 2500, customerEmail: "john@example.com" })
//   .then((order) => console.log(order));

const Serializable = (Base) =>
  class extends Base {
    toJSON() {
      return { type: `${this.constructor.name}`, ...this };
    }
  };

const Timestamped = (Base) =>
  class extends Base {
    constructor(...args) {
      super(...args);
      this.createdAt = new Date(0).toISOString();
    }
  };

class Entity {
  constructor(id) {
    this.id = id;
  }
}

class Invoice extends Serializable(Timestamped(Entity)) {}

console.log(JSON.stringify(new Invoice("inv_1")));
