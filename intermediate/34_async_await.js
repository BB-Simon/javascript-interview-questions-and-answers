async function getX() {
  return 5;
}

async function getError() {
  throw new Error("Opps, something went wrong");
}

// console.log(getX() instanceof Promise); // Promise { 5 }
// console.log(getError());
// console.log(getError() instanceof Promise);
// getX().then((x) => console.log(x)); // 5
// getError().then((x) => console.log(x)); // unhandled promise rejection warning
// getError().catch((e) => console.log(e.message));
//
// console.log(await Promise.all([1, 2]));

console.log(new Array(5));
