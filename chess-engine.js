// ===================== Kamido Chess =====================
// Full rules chess engine (legal move generation, check/mate/stalemate,
// castling, en passant, promotion) + simple minimax AI + DOM UI.

const FILES = ['a','b','c','d','e','f','g','h'];
// Kept for aria-labels / text fallbacks only — visuals now use PIECE_SVG below.
const PIECE_UNICODE = {
  w: { k:'♔', q:'♕', r:'♖', b:'♗', n:'♘', p:'♙' },
  b: { k:'♚', q:'♛', r:'♜', b:'♝', n:'♞', p:'♟' }
};
const PIECE_NAME = { k:'King', q:'Queen', r:'Rook', b:'Bishop', n:'Knight', p:'Pawn' };
const PIECE_VALUE = { p:100, n:320, b:330, r:500, q:900, k:20000 };

// ---- SVG piece artwork ----
// Original simplified Staunton-style silhouettes, drawn on a 45x45 grid.
// Each entry is the inner <g> content (paths/shapes only, no outer <svg>).
const PIECE_BODY = {
  p: `
    <circle cx="22.5" cy="11.5" r="6"/>
    <path d="M17.5,19 L27.5,19 L29,23 L16,23 Z"/>
    <path d="M16,32 C16,24.5 18,21.5 19.3,19 L25.7,19 C27,21.5 29,24.5 29,32 Z"/>
  `,
  r: `
    <rect x="10" y="8" width="5" height="6"/>
    <rect x="20" y="8" width="5" height="6"/>
    <rect x="30" y="8" width="5" height="6"/>
    <rect x="9" y="14" width="27" height="4.5"/>
    <path d="M14,32 L31,32 L28.5,18.5 L16.5,18.5 Z"/>
    <rect x="13" y="32" width="19" height="2.2"/>
  `,
  n: `
    <path d="M31.5,33 C31.8,29.8 30.6,28 28.8,26.6 C30.6,24.7 31.6,22 30.2,19 C29,16.4 26.4,15.6 25.6,14 C26.6,12.2 25.7,10 23.4,10 C21.6,10 20.8,11.2 20.2,12.4 C16.9,12.6 13.6,14.8 12.6,18.2 C11.8,21 12.6,23 14.2,24.2 C12.6,25.4 11.6,27.4 11.6,29.6 L11.6,33 Z"/>
    <circle cx="20.5" cy="15.2" r="1.15" fill="var(--eye-color, #cf3b3b)"/>
    <path d="M13.5,20.5 C15.5,19.6 17.6,19.4 19.4,20.2" fill="none" stroke-width="1.1"/>
  `,
  b: `
    <circle cx="22.5" cy="7" r="2.6"/>
    <path d="M19,13 L26,13 L27.6,16.2 L17.4,16.2 Z"/>
    <path d="M15.2,32 C15.2,23.6 18.2,19.2 20.3,16.2 L24.7,16.2 C26.8,19.2 29.8,23.6 29.8,32 Z"/>
    <path d="M20.6,20.5 L24.4,24.3" stroke-width="1.3" fill="none"/>
    <rect x="14" y="32" width="17" height="2.2"/>
  `,
  q: `
    <circle cx="12.5" cy="10.5" r="2"/>
    <circle cx="18.5" cy="7.5" r="2"/>
    <circle cx="22.5" cy="6.3" r="2"/>
    <circle cx="26.5" cy="7.5" r="2"/>
    <circle cx="32.5" cy="10.5" r="2"/>
    <path d="M12.5,12.3 L18.2,25 L14,29 M32.5,12.3 L26.8,25 L31,29 M18.5,9.3 L21.3,24 M26.5,9.3 L23.7,24" stroke-width="1.6" fill="none" stroke-linejoin="round"/>
    <path d="M14,29 L31,29 L28.5,17 L17.5,17 Z"/>
    <path d="M13,32 L32,32 L31,29 L14,29 Z"/>
    <rect x="12.5" y="32" width="20" height="2.4"/>
  `,
  k: `
    <rect x="21.2" y="4" width="2.6" height="7.5"/>
    <rect x="18.5" y="6.6" width="8" height="2.6"/>
    <path d="M17,17.5 L28,17.5 L26,12.2 L19,12.2 Z"/>
    <path d="M15,32 C15,23.4 17.5,19 19.5,17.5 L25.5,17.5 C27.5,19 30,23.4 30,32 Z"/>
    <path d="M15,26 C18,24.3 27,24.3 30,26" stroke-width="1.3" fill="none"/>
    <rect x="13.5" y="32" width="18" height="2.4"/>
  `
};

// Common base every piece stands on
const PIECE_BASE = `<rect x="9.5" y="34.6" width="26" height="2.6" rx="0.6"/><rect x="6.5" y="37.4" width="32" height="2.8" rx="0.7"/>`;

function pieceSVGMarkup(type, color){
  const isWhite = color === 'w';
  const fill = isWhite ? '#f6f3ea' : '#2b2b2b';
  const stroke = isWhite ? '#2a2a2a' : '#0a0a0a';
  const eye = isWhite ? '#b23b2f' : '#e08a6a';
  return `<svg viewBox="0 0 45 45" style="--eye-color:${eye}" role="img" aria-label="${PIECE_NAME[type]}">
    <g fill="${fill}" stroke="${stroke}" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round">
      ${PIECE_BODY[type]}
      ${PIECE_BASE}
    </g>
  </svg>`;
}

// Piece-square tables (from white's perspective, row 0 = rank8 ... row7 = rank1)
const PST = {
  p: [
    [0,0,0,0,0,0,0,0],
    [50,50,50,50,50,50,50,50],
    [10,10,20,30,30,20,10,10],
    [5,5,10,25,25,10,5,5],
    [0,0,0,20,20,0,0,0],
    [5,-5,-10,0,0,-10,-5,5],
    [5,10,10,-20,-20,10,10,5],
    [0,0,0,0,0,0,0,0]
  ],
  n: [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,0,0,0,0,-20,-40],
    [-30,0,10,15,15,10,0,-30],
    [-30,5,15,20,20,15,5,-30],
    [-30,0,15,20,20,15,0,-30],
    [-30,5,10,15,15,10,5,-30],
    [-40,-20,0,5,5,0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50]
  ],
  b: [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,0,0,0,0,0,0,-10],
    [-10,0,5,10,10,5,0,-10],
    [-10,5,5,10,10,5,5,-10],
    [-10,0,10,10,10,10,0,-10],
    [-10,10,10,10,10,10,10,-10],
    [-10,5,0,0,0,0,5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20]
  ],
  r: [
    [0,0,0,0,0,0,0,0],
    [5,10,10,10,10,10,10,5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [0,0,0,5,5,0,0,0]
  ],
  q: [
    [-20,-10,-10,-5,-5,-10,-10,-20],
    [-10,0,0,0,0,0,0,-10],
    [-10,0,5,5,5,5,0,-10],
    [-5,0,5,5,5,5,0,-5],
    [0,0,5,5,5,5,0,-5],
    [-10,5,5,5,5,5,0,-10],
    [-10,0,5,0,0,0,0,-10],
    [-20,-10,-10,-5,-5,-10,-10,-20]
  ],
  k: [
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [20,20,0,0,0,0,20,20],
    [20,30,10,0,0,10,30,20]
  ]
};

function initialBoard(){
  const b = Array.from({length:8}, () => Array(8).fill(null));
  const backRank = ['r','n','b','q','k','b','n','r'];
  for(let f=0; f<8; f++){
    b[0][f] = { type: backRank[f], color:'b' };
    b[1][f] = { type:'p', color:'b' };
    b[6][f] = { type:'p', color:'w' };
    b[7][f] = { type: backRank[f], color:'w' };
  }
  return b;
}

class Game {
  constructor(){
    this.reset();
  }
  reset(){
    this.board = initialBoard();
    this.turn = 'w';
    this.castling = { wK:true, wQ:true, bK:true, bQ:true };
    this.enPassant = null; // {row,col} square that can be captured onto
    this.history = []; // list of move records for undo + notation
    this.halfmoveClock = 0;
    this.positionCounts = {};
    this.gameOver = false;
    this.result = null; // 'checkmate-w','checkmate-b','stalemate','draw'
  }

  clone(){
    const g = new Game();
    g.board = this.board.map(row => row.map(c => c ? {...c} : null));
    g.turn = this.turn;
    g.castling = {...this.castling};
    g.enPassant = this.enPassant ? {...this.enPassant} : null;
    g.history = this.history.slice();
    g.halfmoveClock = this.halfmoveClock;
    g.gameOver = this.gameOver;
    g.result = this.result;
    return g;
  }

  inBounds(r,c){ return r>=0 && r<8 && c>=0 && c<8; }

  findKing(color){
    for(let r=0;r<8;r++) for(let c=0;c<8;c++){
      const p = this.board[r][c];
      if(p && p.type==='k' && p.color===color) return {row:r,col:c};
    }
    return null;
  }

  // Is square (r,c) attacked by `byColor`?
  isAttacked(r, c, byColor){
    const board = this.board;
    // pawn attacks
    const dir = byColor==='w' ? 1 : -1; // white pawns attack upward (toward row-1), stored so white moves row-1
    const pr = r + dir;
    for(const dc of [-1,1]){
      const pc = c + dc;
      if(this.inBounds(pr,pc)){
        const p = board[pr][pc];
        if(p && p.color===byColor && p.type==='p') return true;
      }
    }
    // knight
    const knightMoves = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for(const [dr,dc] of knightMoves){
      const nr=r+dr, nc=c+dc;
      if(this.inBounds(nr,nc)){
        const p = board[nr][nc];
        if(p && p.color===byColor && p.type==='n') return true;
      }
    }
    // king
    for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){
      if(!dr && !dc) continue;
      const nr=r+dr, nc=c+dc;
      if(this.inBounds(nr,nc)){
        const p = board[nr][nc];
        if(p && p.color===byColor && p.type==='k') return true;
      }
    }
    // sliding: rook/queen (orthogonal)
    const rookDirs = [[-1,0],[1,0],[0,-1],[0,1]];
    for(const [dr,dc] of rookDirs){
      let nr=r+dr, nc=c+dc;
      while(this.inBounds(nr,nc)){
        const p = board[nr][nc];
        if(p){
          if(p.color===byColor && (p.type==='r'||p.type==='q')) return true;
          break;
        }
        nr+=dr; nc+=dc;
      }
    }
    // sliding: bishop/queen (diagonal)
    const bishopDirs = [[-1,-1],[-1,1],[1,-1],[1,1]];
    for(const [dr,dc] of bishopDirs){
      let nr=r+dr, nc=c+dc;
      while(this.inBounds(nr,nc)){
        const p = board[nr][nc];
        if(p){
          if(p.color===byColor && (p.type==='b'||p.type==='q')) return true;
          break;
        }
        nr+=dr; nc+=dc;
      }
    }
    return false;
  }

  isInCheck(color){
    const k = this.findKing(color);
    if(!k) return false;
    return this.isAttacked(k.row, k.col, color==='w'?'b':'w');
  }

  // Pseudo-legal moves for piece at r,c (does not check for self-check)
  pseudoMovesFor(r,c){
    const p = this.board[r][c];
    if(!p) return [];
    const moves = [];
    const color = p.color;
    const opp = color==='w'?'b':'w';
    const push = (nr,nc,flags={}) => {
      if(!this.inBounds(nr,nc)) return;
      const target = this.board[nr][nc];
      if(target && target.color===color) return;
      moves.push({from:{row:r,col:c}, to:{row:nr,col:nc}, piece:p.type, color, capture: !!target, ...flags});
    };

    if(p.type==='p'){
      const dir = color==='w' ? -1 : 1;
      const startRow = color==='w' ? 6 : 1;
      const promoRow = color==='w' ? 0 : 7;
      // forward
      if(this.inBounds(r+dir,c) && !this.board[r+dir][c]){
        if(r+dir===promoRow){
          for(const promo of ['q','r','b','n']) push(r+dir,c,{promotion:promo});
        } else {
          push(r+dir,c);
        }
        if(r===startRow && !this.board[r+2*dir][c]){
          push(r+2*dir,c,{doubleStep:true});
        }
      }
      // captures
      for(const dc of [-1,1]){
        const nr=r+dir, nc=c+dc;
        if(!this.inBounds(nr,nc)) continue;
        const target = this.board[nr][nc];
        if(target && target.color===opp){
          if(nr===promoRow){
            for(const promo of ['q','r','b','n']) moves.push({from:{row:r,col:c}, to:{row:nr,col:nc}, piece:'p', color, capture:true, promotion:promo});
          } else {
            moves.push({from:{row:r,col:c}, to:{row:nr,col:nc}, piece:'p', color, capture:true});
          }
        } else if(this.enPassant && this.enPassant.row===nr && this.enPassant.col===nc){
          moves.push({from:{row:r,col:c}, to:{row:nr,col:nc}, piece:'p', color, capture:true, enPassant:true});
        }
      }
    }

    if(p.type==='n'){
      const knightMoves = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
      for(const [dr,dc] of knightMoves) push(r+dr,c+dc);
    }

    if(p.type==='k'){
      for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){
        if(!dr && !dc) continue;
        push(r+dr,c+dc);
      }
      // castling
      const row = color==='w' ? 7 : 0;
      if(r===row && c===4 && !this.isInCheck(color)){
        // kingside
        const kFlag = color==='w' ? 'wK' : 'bK';
        const qFlag = color==='w' ? 'wQ' : 'bQ';
        if(this.castling[kFlag] && !this.board[row][5] && !this.board[row][6]
           && this.board[row][7] && this.board[row][7].type==='r' && this.board[row][7].color===color
           && !this.isAttacked(row,5,opp) && !this.isAttacked(row,6,opp)){
          moves.push({from:{row:r,col:c}, to:{row:row,col:6}, piece:'k', color, castle:'K'});
        }
        if(this.castling[qFlag] && !this.board[row][1] && !this.board[row][2] && !this.board[row][3]
           && this.board[row][0] && this.board[row][0].type==='r' && this.board[row][0].color===color
           && !this.isAttacked(row,3,opp) && !this.isAttacked(row,2,opp)){
          moves.push({from:{row:r,col:c}, to:{row:row,col:2}, piece:'k', color, castle:'Q'});
        }
      }
    }

    if(p.type==='r' || p.type==='q'){
      const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
      for(const [dr,dc] of dirs){
        let nr=r+dr, nc=c+dc;
        while(this.inBounds(nr,nc)){
          const target = this.board[nr][nc];
          push(nr,nc);
          if(target) break;
          nr+=dr; nc+=dc;
        }
      }
    }
    if(p.type==='b' || p.type==='q'){
      const dirs = [[-1,-1],[-1,1],[1,-1],[1,1]];
      for(const [dr,dc] of dirs){
        let nr=r+dr, nc=c+dc;
        while(this.inBounds(nr,nc)){
          const target = this.board[nr][nc];
          push(nr,nc);
          if(target) break;
          nr+=dr; nc+=dc;
        }
      }
    }
    return moves;
  }

  // Apply a move to the board in-place (no legality check). Returns undo info.
  applyMove(move){
    const { from, to } = move;
    const board = this.board;
    const piece = board[from.row][from.col];
    const captured = board[to.row][to.col];
    const undo = {
      move, captured, from, to,
      prevCastling: {...this.castling},
      prevEnPassant: this.enPassant ? {...this.enPassant} : null,
      prevHalfmove: this.halfmoveClock,
      rookFrom:null, rookTo:null, rookPiece:null,
      enPassantCaptured:null, enPassantCapturedSquare:null,
      wasFirstMovePiece: piece
    };

    // en passant capture removes pawn behind target square
    if(move.enPassant){
      const capRow = move.color==='w' ? to.row+1 : to.row-1;
      undo.enPassantCaptured = board[capRow][to.col];
      undo.enPassantCapturedSquare = {row:capRow, col:to.col};
      board[capRow][to.col] = null;
    }

    board[to.row][to.col] = piece;
    board[from.row][from.col] = null;

    // promotion
    if(move.promotion){
      board[to.row][to.col] = { type: move.promotion, color: move.color };
    }

    // castling rook move
    if(move.castle){
      const row = move.color==='w' ? 7 : 0;
      if(move.castle==='K'){
        undo.rookFrom = {row,col:7}; undo.rookTo = {row,col:5};
        undo.rookPiece = board[row][7];
        board[row][5] = board[row][7];
        board[row][7] = null;
      } else {
        undo.rookFrom = {row,col:0}; undo.rookTo = {row,col:3};
        undo.rookPiece = board[row][0];
        board[row][3] = board[row][0];
        board[row][0] = null;
      }
    }

    // update castling rights
    if(piece.type==='k'){
      if(piece.color==='w'){ this.castling.wK=false; this.castling.wQ=false; }
      else { this.castling.bK=false; this.castling.bQ=false; }
    }
    if(piece.type==='r'){
      if(move.from.row===7 && move.from.col===0) this.castling.wQ=false;
      if(move.from.row===7 && move.from.col===7) this.castling.wK=false;
      if(move.from.row===0 && move.from.col===0) this.castling.bQ=false;
      if(move.from.row===0 && move.from.col===7) this.castling.bK=false;
    }
    // if a rook is captured on its home square
    if(captured && captured.type==='r'){
      if(to.row===7 && to.col===0) this.castling.wQ=false;
      if(to.row===7 && to.col===7) this.castling.wK=false;
      if(to.row===0 && to.col===0) this.castling.bQ=false;
      if(to.row===0 && to.col===7) this.castling.bK=false;
    }

    // en passant target
    if(move.doubleStep){
      const midRow = (from.row+to.row)/2;
      this.enPassant = {row:midRow, col:from.col};
    } else {
      this.enPassant = null;
    }

    // halfmove clock
    if(piece.type==='p' || move.capture) this.halfmoveClock = 0;
    else this.halfmoveClock++;

    return undo;
  }

  undoMove(undo){
    const board = this.board;
    const { move } = undo;
    const piece = board[move.to.row][move.to.col];
    // revert promotion: restore pawn
    let movedPiece = piece;
    if(move.promotion){
      movedPiece = { type:'p', color: move.color };
    }
    board[move.from.row][move.from.col] = movedPiece;
    board[move.to.row][move.to.col] = undo.captured || null;

    if(move.enPassant){
      board[move.to.row][move.to.col] = null;
      board[undo.enPassantCapturedSquare.row][undo.enPassantCapturedSquare.col] = undo.enPassantCaptured;
    }
    if(move.castle){
      board[undo.rookFrom.row][undo.rookFrom.col] = undo.rookPiece;
      board[undo.rookTo.row][undo.rookTo.col] = null;
    }
    this.castling = undo.prevCastling;
    this.enPassant = undo.prevEnPassant;
    this.halfmoveClock = undo.prevHalfmove;
  }

  // All legal moves for a color
  legalMoves(color){
    const all = [];
    for(let r=0;r<8;r++) for(let c=0;c<8;c++){
      const p = this.board[r][c];
      if(p && p.color===color){
        const pseudo = this.pseudoMovesFor(r,c);
        for(const m of pseudo){
          const undo = this.applyMove(m);
          const kingSafe = !this.isInCheck(color);
          this.undoMove(undo);
          if(kingSafe) all.push(m);
        }
      }
    }
    return all;
  }

  makeMove(move){
    const undo = this.applyMove(move);
    this.history.push({move, undo, boardSnapshotNotation: this.toAlgebraic(move, undo)});
    this.turn = this.turn==='w' ? 'b' : 'w';
    this.updateGameStatus();
    return undo;
  }

  undoLast(){
    if(this.history.length===0) return;
    const last = this.history.pop();
    this.undoMove(last.undo);
    this.turn = this.turn==='w' ? 'b' : 'w';
    this.gameOver = false;
    this.result = null;
  }

  updateGameStatus(){
    const moves = this.legalMoves(this.turn);
    const inCheck = this.isInCheck(this.turn);
    if(moves.length===0){
      this.gameOver = true;
      this.result = inCheck ? ('checkmate-' + (this.turn==='w'?'b':'w')) : 'stalemate';
    } else if(this.halfmoveClock >= 100){
      this.gameOver = true;
      this.result = 'draw-50move';
    } else if(this.isInsufficientMaterial()){
      this.gameOver = true;
      this.result = 'draw-material';
    } else {
      this.gameOver = false;
      this.result = null;
    }
  }

  isInsufficientMaterial(){
    let pieces = [];
    for(let r=0;r<8;r++) for(let c=0;c<8;c++){
      const p = this.board[r][c];
      if(p && p.type!=='k') pieces.push(p.type);
    }
    if(pieces.length===0) return true;
    if(pieces.length===1 && (pieces[0]==='n' || pieces[0]==='b')) return true;
    return false;
  }

  toAlgebraic(move, undo){
    // simplified SAN
    if(move.castle==='K') return 'O-O';
    if(move.castle==='Q') return 'O-O-O';
    const pieceLetters = { p:'', n:'N', b:'B', r:'R', q:'Q', k:'K' };
    let s = pieceLetters[move.piece];
    if(move.piece==='p' && move.capture) s += FILES[move.from.col];
    if(move.capture) s += 'x';
    s += FILES[move.to.col] + (8-move.to.row);
    if(move.promotion) s += '=' + move.promotion.toUpperCase();
    return s;
  }
}

// ===================== AI =====================
function evaluateBoard(game){
  let score = 0;
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p = game.board[r][c];
    if(!p) continue;
    const val = PIECE_VALUE[p.type];
    const pstRow = p.color==='w' ? r : 7-r;
    const pst = PST[p.type][pstRow][c];
    const sign = p.color==='w' ? 1 : -1;
    score += sign * (val + pst);
  }
  return score;
}

function minimax(game, depth, alpha, beta, maximizing){
  if(depth===0 || game.gameOver){
    return { score: evaluateBoard(game), move:null };
  }
  const color = maximizing ? 'w' : 'b';
  const moves = game.legalMoves(color);
  if(moves.length===0){
    const inCheck = game.isInCheck(color);
    if(inCheck) return { score: maximizing ? -100000-depth : 100000+depth, move:null };
    return { score: 0, move:null };
  }
  // simple move ordering: captures first
  moves.sort((a,b) => (b.capture?1:0) - (a.capture?1:0));

  let bestMove = moves[0];
  if(maximizing){
    let maxEval = -Infinity;
    for(const m of moves){
      const undo = game.applyMove(m);
      game.turn = 'b';
      const wasOver = game.gameOver;
      game.gameOver = false;
      const result = minimax(game, depth-1, alpha, beta, false);
      game.gameOver = wasOver;
      game.turn = 'w';
      game.undoMove(undo);
      if(result.score > maxEval){ maxEval = result.score; bestMove = m; }
      alpha = Math.max(alpha, result.score);
      if(beta <= alpha) break;
    }
    return { score:maxEval, move:bestMove };
  } else {
    let minEval = Infinity;
    for(const m of moves){
      const undo = game.applyMove(m);
      game.turn = 'w';
      const wasOver = game.gameOver;
      game.gameOver = false;
      const result = minimax(game, depth-1, alpha, beta, true);
      game.gameOver = wasOver;
      game.turn = 'b';
      game.undoMove(undo);
      if(result.score < minEval){ minEval = result.score; bestMove = m; }
      beta = Math.min(beta, result.score);
      if(beta <= alpha) break;
    }
    return { score:minEval, move:bestMove };
  }
}

function getAIMove(game, difficulty){
  const depth = difficulty===1 ? 1 : difficulty===2 ? 2 : 3;
  // add slight randomness for easy mode
  if(difficulty===1 && Math.random() < 0.35){
    const moves = game.legalMoves(game.turn);
    if(moves.length){
      moves.sort((a,b) => (b.capture?1:0) - (a.capture?1:0));
      return moves[Math.floor(Math.random()*Math.min(3,moves.length))];
    }
  }
  const maximizing = game.turn === 'w';
  const result = minimax(game, depth, -Infinity, Infinity, maximizing);
  return result.move;
}

// ===================== UI =====================
const boardEl = document.getElementById('board');
const statusEl = document.getElementById('status');
const historyEl = document.getElementById('history');
const topCapsEl = document.getElementById('topCaps');
const bottomCapsEl = document.getElementById('bottomCaps');
const topNameEl = document.getElementById('topName');
const bottomNameEl = document.getElementById('bottomName');

let game = new Game();
let selected = null; // {row,col}
let legalTargets = [];
let flipped = false;
let mode = 'ai'; // 'ai' or 'friend'
let difficulty = 2;
let lastMove = null;
let aiThinking = false;

function squareId(r,c){ return r*8+c; }

function buildBoardDOM(){
  boardEl.innerHTML = '';
  for(let i=0;i<64;i++){
    const r = Math.floor(i/8), c = i%8;
    const sq = document.createElement('div');
    sq.className = 'sq ' + (((r+c)%2===0) ? 'light':'dark');
    sq.dataset.row = r;
    sq.dataset.col = c;
    sq.addEventListener('click', onSquareClick);
    boardEl.appendChild(sq);
  }
}

function displayCoordsFor(r,c){
  return flipped ? {row:7-r, col:7-c} : {row:r, col:c};
}
function boardCoordsFromDisplay(dr,dc){
  return flipped ? {row:7-dr, col:7-dc} : {row:dr, col:dc};
}

function render(){
  const cells = boardEl.children;
  for(let i=0;i<64;i++){
    const dispR = Math.floor(i/8), dispC = i%8;
    const {row:r, col:c} = boardCoordsFromDisplay(dispR, dispC);
    const cellEl = cells[i];
    cellEl.className = 'sq ' + (((r+c)%2===0) ? 'light':'dark');
    cellEl.innerHTML = '';
    cellEl.dataset.row = r;
    cellEl.dataset.col = c;

    if(c===0 || true){
      // show coords along edges only
    }
    if(dispC===0){
      const coord = document.createElement('span');
      coord.className = 'coord';
      coord.textContent = 8-r;
      cellEl.appendChild(coord);
    }

    const piece = game.board[r][c];
    if(piece){
      const wrap = document.createElement('div');
      wrap.className = 'piece ' + (piece.color==='w' ? 'white':'black');
      wrap.innerHTML = pieceSVGMarkup(piece.type, piece.color);
      cellEl.appendChild(wrap);
    }

    if(selected && selected.row===r && selected.col===c){
      cellEl.classList.add('selected');
    }
    if(lastMove && ((lastMove.from.row===r && lastMove.from.col===c) || (lastMove.to.row===r && lastMove.to.col===c))){
      cellEl.classList.add('last');
    }
    const target = legalTargets.find(m => m.to.row===r && m.to.col===c);
    if(target){
      cellEl.classList.add(target.capture ? 'ring' : 'dot');
    }
  }

  // check highlight
  if(!game.gameOver){
    const kingPos = game.findKing(game.turn);
    if(kingPos && game.isInCheck(game.turn)){
      const idx = flipped ? (7-kingPos.row)*8 + (7-kingPos.col) : kingPos.row*8+kingPos.col;
      cells[idx].classList.add('check');
    }
  }

  renderCaptures();
  renderStatus();
  renderHistory();
}

const startCounts = { p:8, n:2, b:2, r:2, q:1 };
function renderCaptures(){
  const counts = { w:{p:0,n:0,b:0,r:0,q:0}, b:{p:0,n:0,b:0,r:0,q:0} };
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p = game.board[r][c];
    if(p) counts[p.color][p.type]++;
  }
  function capturedHTML(color){
    // pieces missing of opposite color = captured by `color`
    const opp = color==='w' ? 'b' : 'w';
    let html = '';
    for(const t of ['q','r','b','n','p']){
      const missing = startCounts[t] - counts[opp][t];
      for(let i=0;i<missing;i++){
        html += `<span class="cap-icon">${pieceSVGMarkup(t, opp)}</span>`;
      }
    }
    return html;
  }
  const whiteCaps = capturedHTML('w'); // white captured black pieces
  const blackCaps = capturedHTML('b');
  if(!flipped){
    bottomCapsEl.innerHTML = whiteCaps;
    topCapsEl.innerHTML = blackCaps;
  } else {
    bottomCapsEl.innerHTML = blackCaps;
    topCapsEl.innerHTML = whiteCaps;
  }
}

function renderStatus(){
  statusEl.className = '';
  if(game.gameOver){
    if(game.result && game.result.startsWith('checkmate')){
      const winner = game.result.endsWith('w') ? 'White' : 'Black';
      statusEl.textContent = `Checkmate — ${winner} wins`;
      statusEl.classList.add('check');
    } else if(game.result === 'stalemate'){
      statusEl.textContent = 'Stalemate — draw';
    } else if(game.result === 'resign'){
      statusEl.textContent = game.resignMsg || 'Game over';
    } else {
      statusEl.textContent = 'Draw';
    }
    return;
  }
  const turnLabel = game.turn==='w' ? 'White' : 'Black';
  if(game.isInCheck(game.turn)){
    statusEl.textContent = `${turnLabel} to move — Check!`;
    statusEl.classList.add('check');
  } else if(aiThinking){
    statusEl.textContent = `${turnLabel} (computer) is thinking...`;
  } else {
    statusEl.textContent = `${turnLabel} to move`;
    if(mode==='ai' && game.turn==='w') statusEl.classList.add('you');
  }
}

function renderHistory(){
  historyEl.innerHTML = '';
  for(let i=0;i<game.history.length;i+=2){
    const row = document.createElement('div');
    row.className = 'mv-row';
    const num = document.createElement('span');
    num.className = 'mv-num';
    num.textContent = (i/2+1) + '.';
    row.appendChild(num);
    const wMove = document.createElement('span');
    wMove.className = 'mv';
    wMove.textContent = game.history[i].boardSnapshotNotation;
    row.appendChild(wMove);
    if(game.history[i+1]){
      const bMove = document.createElement('span');
      bMove.className = 'mv';
      bMove.textContent = game.history[i+1].boardSnapshotNotation;
      row.appendChild(bMove);
    }
    historyEl.appendChild(row);
  }
  historyEl.scrollTop = historyEl.scrollHeight;
}

function onSquareClick(e){
  if(game.gameOver || aiThinking) return;
  const r = parseInt(e.currentTarget.dataset.row);
  const c = parseInt(e.currentTarget.dataset.col);

  if(mode==='ai' && game.turn==='b') return; // not human's turn

  if(selected){
    const move = legalTargets.find(m => m.to.row===r && m.to.col===c);
    if(move){
      performMove(move);
      return;
    }
  }

  const piece = game.board[r][c];
  if(piece && piece.color===game.turn){
    selected = {row:r, col:c};
    legalTargets = game.legalMoves(game.turn).filter(m => m.from.row===r && m.from.col===c);
  } else {
    selected = null;
    legalTargets = [];
  }
  render();
}

function performMove(move){
  if(move.promotion === undefined && needsPromotionChoice(move)){
    showPromotionPicker(move);
    return;
  }
  finalizeMove(move);
}

function needsPromotionChoice(move){
  return false; // promotion choices already enumerated as separate moves (defaults to queen offered first); simple flow below
}

function finalizeMove(move){
  lastMove = move;
  game.makeMove(move);
  selected = null;
  legalTargets = [];
  render();

  if(!game.gameOver && mode==='ai' && game.turn==='b'){
    aiThinking = true;
    render();
    setTimeout(() => {
      const aiMove = getAIMove(game, difficulty);
      if(aiMove){
        lastMove = aiMove;
        game.makeMove(aiMove);
      }
      aiThinking = false;
      render();
    }, 250);
  }
}

// Promotion: if a pawn move to last rank, offer choice among the pre-generated promotion moves
function performMoveWithPromotionCheck(baseMove, allTargetsForSquare){
  const promoMoves = allTargetsForSquare.filter(m => m.to.row===baseMove.to.row && m.to.col===baseMove.to.col && m.promotion);
  if(promoMoves.length > 1){
    showPromotionPicker(promoMoves);
  } else {
    finalizeMove(baseMove);
  }
}

function showPromotionPicker(promoMoves){
  const color = promoMoves[0].color;
  const overlay = document.createElement('div');
  overlay.className = 'promo-overlay';
  const box = document.createElement('div');
  box.className = 'promo-box';
  for(const pType of ['q','r','b','n']){
    const m = promoMoves.find(pm => pm.promotion===pType);
    const btn = document.createElement('button');
    btn.innerHTML = pieceSVGMarkup(pType, color);
    btn.setAttribute('aria-label', 'Promote to ' + PIECE_NAME[pType]);
    btn.addEventListener('click', () => {
      overlay.remove();
      finalizeMove(m);
    });
    box.appendChild(btn);
  }
  overlay.appendChild(box);
  boardEl.style.position = 'relative';
  boardEl.appendChild(overlay);
}

// Patch onSquareClick to route promotions through picker
function onSquareClickFinal(e){
  if(game.gameOver || aiThinking) return;
  const r = parseInt(e.currentTarget.dataset.row);
  const c = parseInt(e.currentTarget.dataset.col);
  if(mode==='ai' && game.turn==='b') return;

  if(selected){
    const targets = legalTargets.filter(m => m.to.row===r && m.to.col===c);
    if(targets.length){
      if(targets.length > 1 && targets[0].promotion){
        showPromotionPicker(targets);
      } else {
        finalizeMove(targets[0]);
      }
      return;
    }
  }

  const piece = game.board[r][c];
  if(piece && piece.color===game.turn){
    selected = {row:r, col:c};
    legalTargets = game.legalMoves(game.turn).filter(m => m.from.row===r && m.from.col===c);
  } else {
    selected = null;
    legalTargets = [];
  }
  render();
}

function attachHandlers(){
  buildBoardDOM();
  for(const cellEl of boardEl.children){
    cellEl.removeEventListener('click', onSquareClick);
    cellEl.addEventListener('click', onSquareClickFinal);
  }
}

function newGame(){
  game = new Game();
  selected = null;
  legalTargets = [];
  lastMove = null;
  aiThinking = false;
  updateNameLabels();
  render();
}

function updateNameLabels(){
  if(mode==='ai'){
    if(!flipped){ bottomNameEl.textContent='You (White)'; topNameEl.textContent='Computer (Black)'; }
    else { bottomNameEl.textContent='Computer (Black)'; topNameEl.textContent='You (White)'; }
  } else {
    if(!flipped){ bottomNameEl.textContent='White'; topNameEl.textContent='Black'; }
    else { bottomNameEl.textContent='Black'; topNameEl.textContent='White'; }
  }
}

document.getElementById('newGameBtn').addEventListener('click', newGame);
document.getElementById('undoBtn').addEventListener('click', () => {
  if(aiThinking) return;
  game.undoLast();
  if(mode==='ai' && game.history.length>0 && game.turn==='b'){
    game.undoLast();
  }
  selected=null; legalTargets=[];
  lastMove = game.history.length ? game.history[game.history.length-1].move : null;
  render();
});
document.getElementById('flipBtn').addEventListener('click', () => {
  flipped = !flipped;
  updateNameLabels();
  render();
});
document.getElementById('resignBtn').addEventListener('click', () => {
  if(game.gameOver) return;
  const loser = game.turn==='w' ? 'White' : 'Black';
  const winner = game.turn==='w' ? 'Black' : 'White';
  game.gameOver = true;
  game.result = 'resign';
  game.resignMsg = `${loser} resigned — ${winner} wins`;
  render();
});

document.getElementById('modeAI').addEventListener('click', () => {
  mode = 'ai';
  document.getElementById('modeAI').classList.add('active');
  document.getElementById('modeFriend').classList.remove('active');
  document.getElementById('diffWrap').style.display = '';
  newGame();
});
document.getElementById('modeFriend').addEventListener('click', () => {
  mode = 'friend';
  document.getElementById('modeFriend').classList.add('active');
  document.getElementById('modeAI').classList.remove('active');
  document.getElementById('diffWrap').style.display = 'none';
  newGame();
});
document.querySelectorAll('.diff-row button').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.diff-row button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    difficulty = parseInt(btn.dataset.d);
  });
});

attachHandlers();
newGame();