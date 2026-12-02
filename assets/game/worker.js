import { chooseMove } from './engine.js';
self.addEventListener('message', ({data}) => {
  self.postMessage(chooseMove(data.fen, data.depth));
});
