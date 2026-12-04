import re
from datetime import datetime, timezone
from typing import Any, Optional

from bson import ObjectId

from config.database import get_db


def _to_iso(value: Any) -> str:
    if isinstance(value, datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.isoformat()
    if value is None:
        return ""
    return str(value)


async def aggregate_users_summary() -> dict[str, Any]:
    """
    Aggregate role counts across `users` (investors, founders/startups) and `admins`,
    while computing unique email identities across collections to avoid double-counting.
    """
    db = get_db()

    role_pipeline = [
        {
            "$group": {
                "_id": {"$toLower": {"$ifNull": ["$role", "investor"]}},
                "count": {"$sum": 1},
            }
        }
    ]
    role_rows = await db.users.aggregate(role_pipeline).to_list(length=20)
    role_map = {str(r["_id"]): int(r["count"]) for r in role_rows if r.get("_id")}

    investors_count = role_map.get("investor", 0)
    founders_count = role_map.get("founder", 0) + role_map.get("startup", 0)
    admins_count = await db.admins.count_documents({})

    unique_email_pipeline = [
        {"$match": {"email": {"$type": "string", "$ne": ""}}},
        {"$project": {"email": {"$toLower": {"$trim": {"input": "$email"}}}}},
        {
            "$unionWith": {
                "coll": "admins",
                "pipeline": [
                    {"$match": {"email": {"$type": "string", "$ne": ""}}},
                    {"$project": {"email": {"$toLower": {"$trim": {"input": "$email"}}}}},
                ],
            }
        },
        {"$group": {"_id": "$email"}},
        {"$count": "total"},
    ]
    unique_rows = await db.users.aggregate(unique_email_pipeline).to_list(length=1)
    unique_total = int(unique_rows[0]["total"]) if unique_rows else 0

    return {
        "total": unique_total,
        "admins": admins_count,
        "investors": investors_count,
        "startups": founders_count,
        "identity_basis": "unique_email_across_collections",
    }


async def count_startups() -> int:
    db = get_db()
    return await db.startups.count_documents({})


async def aggregate_campaigns_summary() -> dict[str, int]:
    """Aggregate campaign counts grouped into Active, Closed, and Draft buckets."""
    db = get_db()
    pipeline = [
        {
            "$project": {
                "norm_status": {
                    "$switch": {
                        "branches": [
                            {
                                "case": {
                                    "$in": [
                                        {"$toLower": {"$trim": {"input": {"$ifNull": ["$status", "draft"]}}}},
                                        ["active", "live"],
                                    ]
                                },
                                "then": "active",
                            },
                            {
                                "case": {
                                    "$in": [
                                        {"$toLower": {"$trim": {"input": {"$ifNull": ["$status", "draft"]}}}},
                                        ["closed", "funded", "completed"],
                                    ]
                                },
                                "then": "closed",
                            },
                        ],
                        "default": "draft",
                    }
                }
            }
        },
        {"$group": {"_id": "$norm_status", "count": {"$sum": 1}}},
    ]
    rows = await db.campaigns.aggregate(pipeline).to_list(length=10)
    counts = {"active": 0, "closed": 0, "draft": 0}
    for row in rows:
        key = str(row.get("_id", "draft"))
        if key in counts:
            counts[key] = int(row.get("count", 0))

    return {
        "total": counts["active"] + counts["closed"] + counts["draft"],
        "active": counts["active"],
        "closed": counts["closed"],
        "draft": counts["draft"],
    }


async def aggregate_investments_summary() -> dict[str, Any]:
    """Aggregate total investment commitments, committed amount, and actual statuses."""
    db = get_db()
    pipeline = [
        {
            "$facet": {
                "totals": [
                    {
                        "$group": {
                            "_id": None,
                            "total_commitments": {"$sum": 1},
                            "total_committed_amount": {
                                "$sum": {"$toDouble": {"$ifNull": ["$amount_committed", 0]}}
                            },
                        }
                    }
                ],
                "by_status": [
                    {
                        "$group": {
                            "_id": {"$ifNull": ["$status", "Unknown"]},
                            "count": {"$sum": 1},
                        }
                    },
                    {"$sort": {"_id": 1}},
                ],
            }
        }
    ]
    result = await db.investment_commitments.aggregate(pipeline).to_list(length=1)
    facet = result[0] if result else {}
    totals_row = facet.get("totals", [{}])[0] if facet.get("totals") else {}
    status_breakdown = {
        str(row["_id"]): int(row["count"])
        for row in facet.get("by_status", [])
        if row.get("_id")
    }

    return {
        "total_commitments": int(totals_row.get("total_commitments", 0)),
        "total_committed_amount": float(totals_row.get("total_committed_amount", 0.0)),
        "status_breakdown": status_breakdown,
    }


async def aggregate_mock_aif_summary() -> dict[str, Any]:
    """
    Aggregate simulated Mock AIF records and references across `mock_aif`
    and `investment_commitments` (deduplicating on shared AIF references).
    """
    db = get_db()
    pipeline = [
        {
            "$project": {
                "ref": {
                    "$trim": {
                        "input": {
                            "$ifNull": ["$aif_reference", {"$ifNull": ["$mock_aif_ref", ""]}]
                        }
                    }
                },
                "status": {"$ifNull": ["$status", "Recorded"]},
                "dedup_key": {
                    "$cond": [
                        {
                            "$ne": [
                                {
                                    "$trim": {
                                        "input": {
                                            "$ifNull": [
                                                "$aif_reference",
                                                {"$ifNull": ["$mock_aif_ref", ""]},
                                            ]
                                        }
                                    }
                                },
                                "",
                            ]
                        },
                        {
                            "$trim": {
                                "input": {
                                    "$ifNull": [
                                        "$aif_reference",
                                        {"$ifNull": ["$mock_aif_ref", ""]},
                                    ]
                                }
                            }
                        },
                        {"$toString": "$_id"},
                    ]
                },
            }
        },
        {
            "$unionWith": {
                "coll": "investment_commitments",
                "pipeline": [
                    {
                        "$project": {
                            "ref": {
                                "$trim": {
                                    "input": {
                                        "$ifNull": [
                                            "$mock_aif_ref",
                                            {"$ifNull": ["$aif_reference", ""]},
                                        ]
                                    }
                                }
                            },
                            "status": {"$ifNull": ["$status", "Sent_to_Merchant_Banker"]},
                        }
                    },
                    {"$match": {"ref": {"$ne": ""}}},
                    {"$addFields": {"dedup_key": "$ref"}},
                ],
            }
        },
        {
            "$group": {
                "_id": "$dedup_key",
                "ref": {"$first": "$ref"},
                "status": {"$first": "$status"},
            }
        },
        {
            "$facet": {
                "totals": [
                    {
                        "$group": {
                            "_id": None,
                            "total_records": {"$sum": 1},
                            "total_references": {
                                "$sum": {"$cond": [{"$ne": ["$ref", ""]}, 1, 0]}
                            },
                        }
                    }
                ],
                "by_status": [
                    {"$group": {"_id": "$status", "count": {"$sum": 1}}},
                    {"$sort": {"_id": 1}},
                ],
            }
        },
    ]
    result = await db.mock_aif.aggregate(pipeline).to_list(length=1)
    facet = result[0] if result else {}
    totals_row = facet.get("totals", [{}])[0] if facet.get("totals") else {}
    status_breakdown = {
        str(row["_id"]): int(row["count"])
        for row in facet.get("by_status", [])
        if row.get("_id")
    }
    total_records = int(totals_row.get("total_records", 0))
    total_references = int(totals_row.get("total_references", 0))

    return {
        "total_records": total_records,
        "total_references": total_references,
        "total_allocations": total_records,
        "status_breakdown": status_breakdown,
    }


def _extract_activity_status(details: Any) -> Optional[str]:
    if not isinstance(details, dict):
        return None
    if "new_status" in details and details["new_status"] is not None:
        return str(details["new_status"])
    if "new_is_active" in details:
        return "Active" if details["new_is_active"] else "Deactivated"
    if "verification" in details:
        return "Verified"
    return None


async def fetch_recent_audit_logs(
    page: int = 1,
    limit: int = 8,
    action: Optional[str] = None,
    search: Optional[str] = None,
) -> dict[str, Any]:
    """Fetch paginated administrator activities sorted by newest timestamp first."""
    db = get_db()
    query: dict[str, Any] = {}
    if action and action != "all":
        query["action"] = action
    if search and search.strip():
        escaped = re.escape(search.strip())
        regex = {"$regex": escaped, "$options": "i"}
        query["$or"] = [
            {"admin_email": regex},
            {"action": regex},
            {"target_type": regex},
            {"target_id": regex},
        ]

    total = await db.admin_audit_logs.count_documents(query)
    skip = max(page - 1, 0) * limit
    docs = (
        await db.admin_audit_logs.find(query)
        .sort("created_at", -1)
        .skip(skip)
        .limit(limit)
        .to_list(length=limit)
    )

    admin_object_ids = [
        ObjectId(str(d["admin_id"]))
        for d in docs
        if d.get("admin_id") and ObjectId.is_valid(str(d["admin_id"]))
    ]
    admin_names: dict[str, str] = {}
    if admin_object_ids:
        async for adm in db.admins.find(
            {"_id": {"$in": admin_object_ids}}, {"full_name": 1, "name": 1}
        ):
            admin_names[str(adm["_id"])] = adm.get("full_name") or adm.get("name") or ""
        async for usr in db.users.find({"_id": {"$in": admin_object_ids}}, {"name": 1}):
            admin_names.setdefault(str(usr["_id"]), usr.get("name") or "")

    items = []
    for doc in docs:
        adm_id = str(doc.get("admin_id", ""))
        adm_email = str(doc.get("admin_email", ""))
        adm_name = admin_names.get(adm_id) or adm_email.split("@")[0] or "Administrator"
        details = doc.get("details", {})
        items.append(
            {
                "id": str(doc["_id"]),
                "admin_id": adm_id,
                "admin_name": adm_name,
                "admin_email": adm_email,
                "action": str(doc.get("action", "")),
                "target_type": str(doc.get("target_type", "")),
                "target_id": str(doc.get("target_id", "")),
                "status": _extract_activity_status(details),
                "details": details if details is not None else {},
                "created_at": _to_iso(doc.get("created_at")),
            }
        )

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
    }
