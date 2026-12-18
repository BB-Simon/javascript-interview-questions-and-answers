// console.log(+"3" + 3);
// console.log(+"3" + 3);
// console.log("3" - 3);
// console.log(-"3" - 3);
// console.log(5 / 0);
// console.log(-5 / 0);
// console.log(0 / 0);
// console.log(0 / 5);

// let x = 5;

// console.log(x++);
// console.log(x);
// console.log(++x);
// console.log(x);

const sum = 0.1 + 0.2;
console.log(sum);
console.log(sum == 0.3);

function nearEqual(a, b, epsiln = Number.EPSILON) {
  console.log(a, b, epsiln);
  console.log(a - b);
  console.log(Math.abs(a - b));
  console.log(Math.abs(a - b) < epsiln);
}

// nearEqual(sum, 0.3);
