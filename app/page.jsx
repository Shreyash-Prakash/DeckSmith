import DeckSmith from './components/DeckSmith';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
export default function Page() {
  const elixirSrc=['elixir.png','elixir.webp'].find(name=>existsSync(join(process.cwd(),'public','icons',name)));
  return <DeckSmith elixirSrc={elixirSrc?`/icons/${elixirSrc}`:null} />;
}
