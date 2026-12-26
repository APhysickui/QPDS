"""The source server and packaged application serve the same card artwork."""
from backend.api.app import app


def test_table_artwork_and_conditional_requests():
    with app.test_client() as client:
        for name in ('grain', 'ink-s', 'ink-h', 'ink-d', 'ink-c',
                     'preview-s', 'preview-h', 'preview-d', 'preview-c'):
            url = '/assets/table/{}.webp'.format(name)
            with client.get(url) as response:
                assert response.status_code == 200
                assert response.mimetype == 'image/webp'
                assert response.data[:4] == b'RIFF' and response.data[8:12] == b'WEBP'
                if name.startswith('preview-'):
                    # Keep these below Vite's inline limit for the Pages build.
                    assert len(response.data) < 4096
                etag = response.headers['ETag']
            with client.get(url, headers={'If-None-Match': etag}) as unchanged:
                assert unchanged.status_code == 304


def test_local_typography_and_asset_boundaries():
    with app.test_client() as client:
        for name in ('noto-serif-headings', 'crimson-400', 'instrument-serif-regular'):
            with client.get('/assets/fonts/{}.woff2'.format(name)) as response:
                assert response.data[:4] == b'wOF2'
        for family in ('crimson', 'instrument', 'manrope', 'noto-serif'):
            with client.get('/assets/fonts/{}-license.txt'.format(family)) as response:
                assert b'SIL OPEN FONT LICENSE' in response.data
        for path in ('/assets/table/unused.webp', '/assets/table/ink-s.png',
                     '/vite.config.js', '/package.json', '/tests/picker.test.js'):
            assert client.get(path).status_code == 404
