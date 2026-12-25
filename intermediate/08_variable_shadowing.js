// function foo() {
//   let x = 20;
//   console.log(x); // 20
//   // function logX() {
//   //   var x = 30;
//   //   console.log(x); // 30
//   // }
//   // logX();
//   if (true) {
//     let x = 40;
//     console.log(x); // 40
//   }
// }

// foo();

function foo() {
  const xy = {
    x: 20,
    y: 30,
  };
  console.log(xy); // { x: 20, y: 30 }
  return xy;
}
const xy = foo();
console.log(xy); // 20 30
xy.x = 40;
console.log(xy); // 40 30
const xy2 = foo();
console.log(xy2); // 20 30
