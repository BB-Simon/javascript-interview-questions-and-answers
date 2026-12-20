function repeat(times, action) {
  for (let i = 0; i < times; i++) {
    const updatedVal = action(i) ** 2;
    console.log(updatedVal);
  }
}

// repeat(5, (x) => {
//   return x + 2;
// });

function createMultiplier(factor) {
  return (num) => num * factor;
}

const double = createMultiplier(2);
const triple = createMultiplier(3);

// console.log(typeof double);
// console.log(double(5));
// console.log(triple(5));

function createValidator(rule, message) {
  return (value) => (rule(value) ? null : message);
}

const isRequired = createValidator((val) => {
  return val !== "" && val !== undefined;
}, "Required");

const isEmail = createValidator((val) => {
  return val.includes("@") && val.includes(".");
}, "Invalid email");

const isHasEnoughChars = createValidator((val) => {
  return val.length >= 8;
}, "Email must have at least 8 characters");

const emailRules = [isRequired, isEmail, isHasEnoughChars];

function validate(value, rules) {
  return rules.map((rule) => rule(value)).filter((err) => err !== null);
}

// console.log(validate("", emailRules));
// console.log(validate("simon", emailRules));
// console.log(validate("simon@test", emailRules));
// console.log(validate("simon@test.com", emailRules));

const logValue = (value) => console.log(value);

// setTimeout(() => logValue("hello"), 1000);

console.log(Array(4).fill(4));
