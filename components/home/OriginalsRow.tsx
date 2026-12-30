import { listOriginals } from '@/config/originals';

export function OriginalsRow() {
  const games = listOriginals({ includeDrafts: false });
  if (games.length === 0) return null;
  return (
    <section>
      <h2 className="mb-3 text-title text-ink">
        <a href="/originals/" className="text-ink">
          PlayHub Originals
        </a>
      </h2>
      <div className="grid max-w-md grid-cols-2 gap-4">
        {games.map((game) => (
          <a key={game.slug} href={`/originals/${game.slug}/`} className="tile">
            <span className="tile-cover">
              <span className="cover-frame">
                <span className="cover-fallback">
                  <span className="cover-title">{game.title}</span>
                </span>
              </span>
            </span>
            <span className="tile-title">{game.title}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
