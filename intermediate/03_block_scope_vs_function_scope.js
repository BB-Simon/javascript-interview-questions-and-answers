// for (var i = 0; i < 2; i++) {
//   console.log(i);
// }
// for (var i = 0; i < 2; i++) {
//   setTimeout(() => {
//     console.log(i);
//   }, 0);
// }
// for (const i = 0; i < 2; i++) {
//   console.log(i);
// }

function checkout(check) {
  if (check) {
    var xVar = 1;
    let xLet = 2;
  }

  console.log(xVar);
  console.log(typeof xLet);
}

checkout(true);
checkout(false);
