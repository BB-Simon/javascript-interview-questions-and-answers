function createCounter() {
  let count = 0;

  function increment() {
    count++;
    console.log(count);
    return count;
  }

  return increment;
}

// const counter = createCounter();
// const counter2 = createCounter();
// counter();
// counter();
// counter();
// counter();
// counter();
// counter2();
// const x = [];
// for (var i = 0; i < 3; i++) {
//   x.push(() => i);
//   let y = () => i;
//   console.log(y());
// }
// console.log(x.map((i) => i()));

function once(fn) {
  let called = false;
  let result;
  return function (...args) {
    if (!called) {
      called = true;
      result = fn(...args);
    }
    return result;
  };
}

// const init = once((x) => {
//   console.log("init");
//   return 2 * x;
// });

// console.log(init(5));
// console.log(init(5));
// console.log(init(5));

function createBankAccount(initialBalance = 0) {
  let balance = initialBalance;
  const history = [];

  function record(type, amount) {
    history.push({ type, amount, at: new Date().toISOString() });
  }

  return {
    deposit(amount) {
      if (amount <= 0) throw new RangeError("Deposit amount must be positive");
      balance += amount;
      record("deposit", amount);
      return balance;
    },
    withdraw(amount) {
      if (amount > balance) throw new RangeError("Insufficient funds");
      balance -= amount;
      record("withdraw", amount);
      return balance;
    },
    getBalance() {
      return balance;
    },
    getHistory() {
      return history.map(({ type, amount, at }) => ({ type, amount, at }));
    },
  };
}

// const account = createBankAccount(100);
// console.log(account.getBalance());
// console.log(account.getHistory());
// account.deposit(50);
// console.log(account.getBalance());
// console.log(account.getHistory());
// account.withdraw(20);
// console.log(account.getBalance());
// console.log(account.getHistory());

// Module pattern

const featureFlag = (() => {
  const flags = new Map();
  const listeners = new Set();

  const notify = (name, value) => {
    for (const listener of listeners) listener(name, value);
  };

  return {
    set(name, value) {
      flags.set(name, Boolean(value));
      notify(name, Boolean(value));
    },
    isEnabled: (name) => flags.get(name) ?? false,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
})();

// const unsubscribe = featureFlag.subscribe((name, value) => {
//   console.log(`Feature ${name} is now ${value}`);
// });

// featureFlag.set("darkMode", true);
// featureFlag.set("newCheckout", true);
// unsubscribe();
// console.log(featureFlag.isEnabled("darkMode"));
// featureFlag.set("lightMode", true);

function debouce(fn, delayMs) {
  let timeoutId;

  return function (...args) {
    if (timeoutId) clearTimeout(timeoutId);
    // timeoutId = setTimeout(() => fn(args), delayMs);
    timeoutId = setTimeout(() => fn.apply(this, args), delayMs);
  };
}

const search = debouce((query) => {
  console.log(`Searching for ${query}`);
}, 100);

search("h");
search("he");
search("hel");
