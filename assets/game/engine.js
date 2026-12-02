import { Chess } from './chess.js';

const value = {p:100,n:315,b:330,r:500,q:900,k:0};
function evaluate(board) {
  let score = 0;
  for (const row of board.board()) {
    for (const piece of row) {
      if (!piece) continue;
      const file = piece.square.charCodeAt(0) - 97;
      const rank = Number(piece.square[1]) - 1;
      const center = 7 - Math.abs(file - 3.5) - Math.abs(rank - 3.5);
      const advance = piece.color === 'w' ? rank : 7 - rank;
      const bonus = piece.type === 'p' ? 5 * advance + 3 * center : ['n','b'].includes(piece.type) ? 9 * center : 0;
      score += (piece.color === board.turn() ? 1 : -1) * (value[piece.type] + bonus);
    }
  }
  return score;
}
function ordered(board) {
  const priority = move => (move.captured ? 10 * value[move.captured] - value[move.piece] : 0) + (move.promotion ? value[move.promotion] : 0);
  return board.moves({verbose:true}).sort((a,b) => priority(b) - priority(a));
}
function search(board, depth, alpha, beta) {
  if (board.isCheckmate()) return -100000 - depth;
  if (board.isDraw()) return 0;
  if (!depth) return evaluate(board);
  let best = -Infinity;
  for (const move of ordered(board)) {
    board.move(move);
    const score = -search(board, depth - 1, -beta, -alpha);
    board.undo();
    best = Math.max(best, score);
    alpha = Math.max(alpha, score);
    if (alpha >= beta) break;
  }
  return best;
}
export function chooseMove(fen, depth) {
  const board = new Chess(fen);
  let best;
  let high = -Infinity;
  for (const move of ordered(board)) {
    board.move(move);
    const score = -search(board, depth - 1, -Infinity, -high) + (depth === 1 ? Math.random() * 90 : 0);
    board.undo();
    if (score > high) {
      high = score;
      best = {from:move.from, to:move.to, promotion:move.promotion};
    }
  }
  return best;
}
