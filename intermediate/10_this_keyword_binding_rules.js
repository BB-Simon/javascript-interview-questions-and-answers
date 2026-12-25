// This in Arrow Functions
// const foo = () => this;
// console.log(foo());

// this in new Fn()
// function Foo() {
//   this.a = 2;
//   console.log(this);
// }

// const foo = new Foo();

// class User {
//   name = "John";

//   constructor(props) {
//     console.log(this);
//     console.log(User.prototype);
//   }

//   foo() {
//     console.log(this);
//   }
// }
// const user = new User();
// user.foo();

// function foo(...args) {
//   console.log(typeof this === "function" ? this() : this);
//   console.log(args);
// }

// const foo1 = foo.call(
//   () => {
//     return { b: 2 };
//   },
//   [1, 2, 3],
//   { a: 2 },
// );

// console.log(foo1);

class Timer {
  constructor() {
    this.second = 0;
  }

  tick() {
    this.second++;
    return this.second;
  }
}

// const timer = new Timer();
// timer.tick();
// timer.tick();
// console.log(timer.second);

// // [(1, 2)].forEach(timer.tick);
// [1, 2].forEach(timer.tick, timer);
// [1, 2].forEach(() => timer.tick());
// [1, 2].forEach(timer.tick.bind(timer));
// console.log(timer.second);

const team = {
  name: "SK",
  members: ["John", "Jane", "Mike"],

  printRegular() {
    return this.members.map(function (member) {
      return `${member} is in ${this?.name}`;
    });
  },

  printArrow() {
    return this.members.map((member) => {
      return `${member} is in ${this?.name}`;
    });
  },
};

// console.log(team.printRegular());
// console.log(team.printArrow());

// const config = {
//   env: "production",
//   getArrorEnv: function () {
//     return this.env;
//   },
// };

// console.log(config.getArrorEnv());

const logger = {
  prefix: "[Bakend API]",
  log(...args) {
    console.log(`${this.prefix} ${args.join("")}`);
  },
};

function withinTime(fn) {
  return function (...args) {
    const start = performance.now();
    const res = fn.apply(this, args);
    // const res = fn(args); // this = undefined throw error
    console.log(`Took ${(performance.now() - start).toFixed(2)} ms`);
    return res;
  };
}

logger.log = withinTime(logger.log);
const res = logger.log("Server started");
console.log(res);
