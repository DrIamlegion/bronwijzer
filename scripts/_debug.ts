import { englishWords } from '../src/lib/find';

const words = ['Gemeenten', 'cursussen', 'laaggeletterden'];
const english = englishWords(words);
console.log(words, english);
const title = 'Building Classroom Community in Elementary Literacy Methods Courses'.toLowerCase();
for (const word of words) console.log('nl', word, title.includes(word.toLowerCase().slice(0, 4)));
for (const word of english) console.log('en', word, title.includes(word.toLowerCase().slice(0, 4)));
