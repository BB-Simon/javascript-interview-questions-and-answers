// console.log(NaN);

// console.log(NaN === NaN);
// console.log(isNaN("Hello"));
// console.log(Number.isNaN("Hello"));

// const x = [1, NaN, 3];
// console.log(x.includes(NaN));
// console.log(x.indexOf(NaN));
// console.log(Number.isFinite(Infinity));
// console.log(Number.isFinite(-Infinity));
// console.log(Number.isFinite(NaN));

function showStcok(quantity) {
  if (quantity == null) {
    console.log("unknown quantity");
    return;
  }

  console.log(quantity);
}

// showStcok(NaN); // unknown quantity
// showStcok(0); // 0
showStcok(null); // unknown quantity
// showStcok(undefined); // unknown quantity
// showStcok(); // unknown quantity

const arr = [1, 0, NaN, null, undefined, 2, 3, [], {}, function () {}];
console.log(arr.filter(Boolean));
