// Functions are values in JavaScript. They can be assigned to variables, passed as arguments to other functions, and returned from functions. This makes them first-class citizens in the language.
const startedAt = new Date();
const formateName = function (name) {
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
};

const formattedName = formateName("simon");
console.log(formattedName); // Output: Simon

// Asynchronous and non-blocking

console.log("Start");

// setTimeout(() => {
//   console.log("Hello from Deilotte");
// }, 0);

// console.log("End");

// for (let i = 0; i < 1000000; i++) {
//   console.log(i);
// }
// for (let i = 0; i < 1000000; i++) {
//   console.log(`The Number is: ${i}`);
// }

const endedAt = new Date();
const timeTaken = endedAt - startedAt;
console.log(`Time taken: ${timeTaken}ms`);

function total(a, b = 3) {
  return a * b + 1;
}

console.log(total(2) + total(2, 1));
