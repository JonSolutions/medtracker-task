#!/usr/bin/env python3
"""
Parses Playwright's JSON reporter output (test-results.json) and prints a
plain pass/fail line per test, using the exact test title as declared in
behavior.spec.js (including its [F2P]/[P2P] tag). This gives the verifier
a simple, greppable summary independent of Playwright's own report format.

Usage: parser.py <path-to-playwright-json-report>
"""
import json
import sys


def iter_tests(node, title_path=None):
    """Recursively walk a Playwright JSON report tree and yield
    (full_title, outcome) pairs for every test found."""
    title_path = title_path or []

    for suite in node.get('suites', []):
        yield from iter_tests(suite, title_path + [suite.get('title', '')])

    for spec in node.get('specs', []):
        full_title = spec.get('title', '')
        for test in spec.get('tests', []):
            results = test.get('results', [])
            outcome = 'failed'
            if results:
                statuses = [r.get('status') for r in results]
                if any(s == 'passed' for s in statuses):
                    outcome = 'passed'
                elif any(s == 'timedOut' for s in statuses):
                    outcome = 'timedOut'
                else:
                    outcome = statuses[-1] or 'failed'
            yield full_title, outcome


def main():
    if len(sys.argv) < 2:
        print('Usage: parser.py <path-to-playwright-json-report>', file=sys.stderr)
        sys.exit(2)

    report_path = sys.argv[1]
    try:
        with open(report_path, 'r') as f:
            data = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError) as e:
        print(f'PARSER_ERROR: could not read/parse {report_path}: {e}', file=sys.stderr)
        sys.exit(1)

    total = 0
    passed = 0
    for full_title, outcome in iter_tests(data):
        total += 1
        status_word = 'PASS' if outcome == 'passed' else 'FAIL'
        if outcome == 'passed':
            passed += 1
        print(f'{status_word}\t{full_title}')

    print(f'---\n{passed}/{total} tests passed')


if __name__ == '__main__':
    main()
