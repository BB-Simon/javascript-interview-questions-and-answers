// const p = await Promise.resolve(1);
// console.log(p);

// const callbacks = [];

// for (var i = 0; i < 3; i++) {
//   ((index) => {
//     callbacks.push(index);
//   })(i);
// }

// console.log(...callbacks);

// const p2 = await Promise.resolve(2);
// console.log(p2);

(function () {
  console.log("IIFE");
})();
