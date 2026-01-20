import { Game } from './Game';

async function main() {
  const game = new Game();
  await game.init();

  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      game.dispose();
    });
  }
}

main().catch(console.error);
