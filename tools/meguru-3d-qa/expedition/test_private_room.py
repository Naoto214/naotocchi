"""Offline regressions for the private-room verification boundary (no live secrets)."""
import io
import unittest
from email.message import Message
from unittest.mock import patch

import check_private_room as room
import check_publication as publish


class Reply(io.BytesIO):
    status = 200
    headers = Message()


class CredentialBoundary(unittest.TestCase):
    def test_only_relative_paths(self):
        for path in ('https://invalid.test/a', '//invalid.test', 'assets/game.js'):
            with self.subTest(path=path), self.assertRaises(ValueError):
                room.read_site(path, 'test-only')

    def test_auth_stays_on_approved_origin_and_cannot_redirect(self):
        key = 'ephemeral-unit-test-value'
        class Opener:
            def open(self, request, timeout):
                self.request = request
                return Reply(room.MARKER)
        opener = Opener()
        with patch('urllib.request.build_opener', return_value=opener):
            status, _, _ = room.read_site('/expedition/', key)
        self.assertEqual(status, 200)
        req = opener.request
        self.assertEqual(req.full_url, 'https://' + room.HOST + '/expedition/')
        self.assertNotIn(key, str(req.headers))
        self.assertEqual(req.get_header(room.HEADER.capitalize()), 'Bearer ' + key)
        handler = room.NoRedirect()
        self.assertIsNone(handler.redirect_request(req, None, 302, '', {}, 'https://invalid.test/'))

    def test_login_or_error_page_is_not_a_successful_authenticated_probe(self):
        with patch.object(room, 'read_site', return_value=(200, {}, b'login')):
            self.assertEqual(room.probe('test-only')[0], 'unexpected')

    def test_redirect_requires_further_verification(self):
        with patch.object(room, 'read_site', return_value=(302, {'Location': '/moved'}, b'')):
            self.assertNotEqual(room.probe('test-only')[0], 'denied')

    def test_unlabelled_opaque_value_is_checked_before_publication(self):
        known = (b'unit-test-example',)
        self.assertTrue(publish.suspicious(b'stack with unit-test-example in a message', known))
        self.assertFalse(publish.suspicious(b'ordinary message', known))

    def test_publication_patterns_reject_literal_values(self):
        for prefix in ('Authorization: Bearer ', 'site_token = "', 'github_pat_'):
            example = (prefix + 'q' * 40 + '"').encode()
            self.assertTrue(any(p.search(example) for p in publish.PATTERNS))

if __name__ == '__main__':
    unittest.main()
