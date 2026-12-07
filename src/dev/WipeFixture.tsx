import Layer from '../components/Layer'

/**
 * DEV FIXTURE for the wipe mechanism (served at /dev/wipe.html by the dev server only; not
 * part of the production build). Test colours are deliberately not palette proposals.
 */
const TEST: { name: string; vars: Record<string, string> }[] = [
  { name: 'A', vars: {} }, // :root base surface
  { name: 'B', vars: { '--paper': '0 160 0', '--ink': '255 255 255' } },
  { name: 'C', vars: { '--paper': '0 0 200', '--ink': '255 255 255' } },
  { name: 'D', vars: { '--paper': '200 0 200', '--ink': '255 255 255' } },
]

export default function WipeFixture() {
  return (
    <main>
      {TEST.map((t) => (
        <Layer key={t.name} id={`layer-${t.name}`} style={t.vars as React.CSSProperties} bodyClassName="min-h-[150vh] px-10 pt-10">
          <p data-probe className="statement text-display-m">
            Layer {t.name}
          </p>
          <p className="mt-4 text-body">small text lives inside the layer and is revealed with it</p>
        </Layer>
      ))}
    </main>
  )
}
