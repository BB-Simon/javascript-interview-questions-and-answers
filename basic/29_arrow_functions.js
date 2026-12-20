function greet(x, ...args) {
  console.log(x, args);
  console.log(this);
}

// greet(23, 23, 43);

// Arrow function
const greet2 = (x, ...args) => {
  console.log(x, args);
  console.log(this);
};

// greet2(2, 3, 4);

const timer = {
  seconds: 0,

  startRegular() {
    [1, 2].forEach(function () {
      console.log(this?.seconds);
      console.log(this);
    });
  },

  startArrow() {
    [1, 2].forEach(() => {
      this.seconds++;
      console.log(this.seconds);
      console.log(this);
    });
  },
};

// timer.startRegular();
// timer.startArrow();

const counter = {
  count: 0,

  startArrow: () => {
    console.log(this);
    console.log(typeof this);
  },

  start() {
    console.log(this);
  },
};

// counter.startArrow();
// counter.start();

console.log(greet.prototype);
console.log(greet2.prototype);
