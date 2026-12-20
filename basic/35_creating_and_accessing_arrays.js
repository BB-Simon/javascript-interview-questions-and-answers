const arr = [1, 2, 3, 4, 5];

// arr.length = 2;
// console.log(arr);
// console.log(arr.at(6));
// console.log(arr.at(-4));
// console.log(Array.from("hello"));
// console.log("hello".split("l"));

const amptyArr = new Array(5);
// console.log(amptyArr[1]);

const arr2 = ["a", "b", "c", "d", "e"];

const sliced = arr2.slice(1, 3);
// console.log(sliced);

// console.log(arr2);

const spliced = arr2.splice(1, 1, "X", "Y", "Z");
// console.log(spliced);
// console.log(arr2);

const vals = ["Hello world!", "Good Morning!"];
// console.log(vals.flatMap((v) => v.split(" ")));

const users = [
  { name: "Simon", team: "web" },
  { name: "Jesmin", team: "opp" },
  { name: "Aya", team: "web" },
];

// const grouped = Object.groupBy(users, (u) => u.team);
// console.log(grouped);

const reducedGrouped = users.reduce((acc, u) => {
  if (!acc[u.team]) {
    acc[u.team] = [];
  }
  acc[u.team] = [...acc[u.team], u];
  return acc;
}, {});
//
// console.log(reducedGrouped);

function myMap(array, callback) {
  let res = [];

  for (let i = 0; i < array.length; i++) {
    res.push(callback(array[i], i, array));
  }
  return res;
}

const arr3 = [1, 2, 3, 4, 5];
console.log(myMap(arr3, (v) => v * 2));
console.log(arr3.map((v) => v * 2));
