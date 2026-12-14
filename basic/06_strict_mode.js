// "use strict";
// console.log(globalThis); // Output: [object global] in Node.js, [object Window] in Browser
// x = 10;

const items = ["apple", "banana", "cherry"];

const copy = items[(0, 1)]; // This will throw an error in strict mode because of the trailing comma

console.log(copy); // Output: [ 'apple', 'banana', 'cherry' ]

const hello = "hello";
(function () {})();
