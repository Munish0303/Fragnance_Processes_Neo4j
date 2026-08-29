"""
Load the Flavour & Fragrance property graph into Neo4j.

Runs the .cypher files in cypher/ in order against a running Neo4j instance.
Works with Neo4j Desktop, Community server, or Aura.

Usage:
    pip install -r requirements.txt
    # set credentials (defaults match a fresh Neo4j Desktop DB)
    python load.py --uri bolt://localhost:7687 --user neo4j --password <your-password>

Or configure via environment variables:
    NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD
"""
import argparse
import os
import re
import sys
from pathlib import Path

try:
    from neo4j import GraphDatabase
except ImportError:
    sys.exit("neo4j driver not installed. Run: pip install -r requirements.txt")

CYPHER_DIR = Path(__file__).resolve().parent.parent / "cypher"
FILES = ["01_schema.cypher", "02_data.cypher"]


def split_statements(text: str) -> list[str]:
    """Split a .cypher file into individual statements on ';' at line ends,
    stripping // line comments. Good enough for these scripts (no ';' in strings)."""
    no_comments = "\n".join(
        line for line in text.splitlines() if not line.strip().startswith("//")
    )
    parts = [s.strip() for s in no_comments.split(";")]
    return [s for s in parts if s]


def run_file(session, path: Path) -> None:
    statements = split_statements(path.read_text(encoding="utf-8"))
    print(f"\n=== {path.name}  ({len(statements)} statements) ===")
    for i, stmt in enumerate(statements, 1):
        summary = session.run(stmt).consume()
        c = summary.counters
        touched = (
            c.nodes_created or c.relationships_created
            or c.properties_set or c.constraints_added or c.indexes_added
        )
        if touched:
            print(
                f"  [{i:>2}] +{c.nodes_created} nodes, +{c.relationships_created} rels, "
                f"{c.properties_set} props set, +{c.constraints_added} constraints, "
                f"+{c.indexes_added} indexes"
            )


def main() -> None:
    ap = argparse.ArgumentParser(description="Load F&F graph into Neo4j")
    ap.add_argument("--uri", default=os.getenv("NEO4J_URI", "bolt://localhost:7687"))
    ap.add_argument("--user", default=os.getenv("NEO4J_USER", "neo4j"))
    ap.add_argument("--password", default=os.getenv("NEO4J_PASSWORD", "neo4j"))
    ap.add_argument("--database", default=os.getenv("NEO4J_DATABASE", "neo4j"))
    ap.add_argument("--wipe", action="store_true",
                    help="DELETE all existing nodes/rels before loading")
    args = ap.parse_args()

    driver = GraphDatabase.driver(args.uri, auth=(args.user, args.password))
    try:
        driver.verify_connectivity()
    except Exception as e:  # noqa: BLE001
        sys.exit(f"Could not connect to {args.uri}: {e}")

    with driver.session(database=args.database) as session:
        if args.wipe:
            print("Wiping existing graph...")
            session.run("MATCH (n) DETACH DELETE n").consume()

        for name in FILES:
            run_file(session, CYPHER_DIR / name)

        # Final counts
        print("\n=== Loaded graph summary ===")
        for rec in session.run(
            "MATCH (n) RETURN labels(n)[0] AS label, count(*) AS c ORDER BY label"
        ):
            print(f"  {rec['label']:<12} {rec['c']} nodes")
        rels = session.run(
            "MATCH ()-[r]->() RETURN type(r) AS t, count(*) AS c ORDER BY t"
        )
        for rec in rels:
            print(f"  [:{rec['t']}] {rec['c']} rels")

    driver.close()
    print("\nDone. Open Neo4j Browser and try:  MATCH (n)-[r]->(m) RETURN n,r,m")


if __name__ == "__main__":
    main()
