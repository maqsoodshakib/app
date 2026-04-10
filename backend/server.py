from fastapi import FastAPI, APIRouter, HTTPException, Query, UploadFile, File
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import io
import csv
import json
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ─── Pydantic Models ───

class CategoryCreate(BaseModel):
    name: str
    color: str = "#3B82F6"
    icon: str = "folder"
    parent_id: Optional[str] = None
    sort_order: int = 0

class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    color: Optional[str] = None
    icon: Optional[str] = None
    parent_id: Optional[str] = None
    sort_order: Optional[int] = None

class TagCreate(BaseModel):
    name: str
    color: str = "#8B5CF6"

class TagUpdate(BaseModel):
    name: Optional[str] = None
    color: Optional[str] = None

class PromptCreate(BaseModel):
    title: str
    content: str
    notes: Optional[str] = None
    reference_link: Optional[str] = None
    category_id: Optional[str] = None
    tag_ids: List[str] = []
    is_favorite: bool = False

class PromptUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    notes: Optional[str] = None
    reference_link: Optional[str] = None
    category_id: Optional[str] = None
    tag_ids: Optional[List[str]] = None
    is_favorite: Optional[bool] = None

class VariationCreate(BaseModel):
    variation_name: str
    content: str

class VariationUpdate(BaseModel):
    variation_name: Optional[str] = None
    content: Optional[str] = None

class ReorderItem(BaseModel):
    id: str
    sort_order: int

class ReorderRequest(BaseModel):
    items: List[ReorderItem]

# ─── Helper ───

def gen_id():
    return str(uuid.uuid4())

def now_iso():
    return datetime.now(timezone.utc).isoformat()

def clean_doc(doc):
    if doc and "_id" in doc:
        del doc["_id"]
    return doc

# ─── Categories ───

@api_router.get("/categories")
async def list_categories():
    cats = await db.categories.find({}, {"_id": 0}).sort("sort_order", 1).to_list(1000)
    return cats

@api_router.post("/categories")
async def create_category(data: CategoryCreate):
    doc = {
        "id": gen_id(),
        "name": data.name,
        "color": data.color,
        "icon": data.icon,
        "parent_id": data.parent_id,
        "sort_order": data.sort_order,
        "created_at": now_iso()
    }
    await db.categories.insert_one(doc)
    return clean_doc(doc)

@api_router.put("/categories/{cat_id}")
async def update_category(cat_id: str, data: CategoryUpdate):
    update = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(400, "No fields to update")
    result = await db.categories.find_one_and_update(
        {"id": cat_id}, {"$set": update}, return_document=True
    )
    if not result:
        raise HTTPException(404, "Category not found")
    return clean_doc(result)

@api_router.delete("/categories/{cat_id}")
async def delete_category(cat_id: str):
    await db.categories.delete_one({"id": cat_id})
    await db.prompts.update_many({"category_id": cat_id}, {"$set": {"category_id": None}})
    return {"ok": True}

@api_router.patch("/categories/reorder")
async def reorder_categories(data: ReorderRequest):
    from pymongo import UpdateOne
    operations = [UpdateOne({"id": item.id}, {"$set": {"sort_order": item.sort_order}}) for item in data.items]
    if operations:
        await db.categories.bulk_write(operations)
    return {"ok": True}

# ─── Tags ───

@api_router.get("/tags")
async def list_tags():
    tags = await db.tags.find({}, {"_id": 0}).to_list(1000)
    # Batch count via aggregation instead of N+1 queries
    pipeline = [{"$group": {"_id": "$tag_id", "count": {"$sum": 1}}}]
    counts_cursor = db.prompt_tags.aggregate(pipeline)
    counts = {doc["_id"]: doc["count"] async for doc in counts_cursor}
    for tag in tags:
        tag["usage_count"] = counts.get(tag["id"], 0)
    return tags

@api_router.post("/tags")
async def create_tag(data: TagCreate):
    existing = await db.tags.find_one({"name": data.name}, {"_id": 0})
    if existing:
        return existing
    doc = {"id": gen_id(), "name": data.name, "color": data.color}
    await db.tags.insert_one(doc)
    return clean_doc(doc)

@api_router.put("/tags/{tag_id}")
async def update_tag(tag_id: str, data: TagUpdate):
    update = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(400, "No fields to update")
    result = await db.tags.find_one_and_update({"id": tag_id}, {"$set": update}, return_document=True)
    if not result:
        raise HTTPException(404, "Tag not found")
    return clean_doc(result)

@api_router.delete("/tags/{tag_id}")
async def delete_tag(tag_id: str):
    await db.tags.delete_one({"id": tag_id})
    await db.prompt_tags.delete_many({"tag_id": tag_id})
    return {"ok": True}

# ─── Prompts ───

async def enrich_prompt(prompt):
    """Add tags and category info to a prompt."""
    pt = await db.prompt_tags.find({"prompt_id": prompt["id"]}, {"_id": 0}).to_list(100)
    tag_ids = [p["tag_id"] for p in pt]
    tags = []
    if tag_ids:
        tags = await db.tags.find({"id": {"$in": tag_ids}}, {"_id": 0}).to_list(100)
    prompt["tags"] = tags
    prompt["tag_ids"] = tag_ids
    if prompt.get("category_id"):
        cat = await db.categories.find_one({"id": prompt["category_id"]}, {"_id": 0})
        prompt["category"] = cat
    else:
        prompt["category"] = None
    return prompt

@api_router.get("/prompts")
async def list_prompts(
    category_id: Optional[str] = None,
    is_favorite: Optional[bool] = None,
    sort_by: str = "updated_at",
    sort_order: str = "desc",
    skip: int = 0,
    limit: int = 100,
    recent: Optional[bool] = None
):
    query = {}
    if category_id:
        query["category_id"] = category_id
    if is_favorite is not None:
        query["is_favorite"] = is_favorite

    sort_dir = -1 if sort_order == "desc" else 1
    sort_field = sort_by if sort_by in ["title", "created_at", "updated_at"] else "updated_at"

    if recent:
        sort_field = "created_at"
        sort_dir = -1

    prompts = await db.prompts.find(query, {"_id": 0}).sort(sort_field, sort_dir).skip(skip).limit(limit).to_list(limit)
    total = await db.prompts.count_documents(query)

    # Batch enrich: load all related data in bulk instead of per-prompt
    prompt_ids = [p["id"] for p in prompts]
    all_pt = await db.prompt_tags.find({"prompt_id": {"$in": prompt_ids}}, {"_id": 0}).to_list(10000)
    all_tag_ids = list({pt["tag_id"] for pt in all_pt})
    all_tags = await db.tags.find({"id": {"$in": all_tag_ids}}, {"_id": 0}).to_list(1000) if all_tag_ids else []
    tag_lookup = {t["id"]: t for t in all_tags}

    cat_ids = list({p["category_id"] for p in prompts if p.get("category_id")})
    all_cats = await db.categories.find({"id": {"$in": cat_ids}}, {"_id": 0}).to_list(100) if cat_ids else []
    cat_lookup = {c["id"]: c for c in all_cats}

    # Build per-prompt tag mapping
    pt_map = {}
    for pt in all_pt:
        pt_map.setdefault(pt["prompt_id"], []).append(pt["tag_id"])

    enriched = []
    for p in prompts:
        p_tag_ids = pt_map.get(p["id"], [])
        p["tags"] = [tag_lookup[tid] for tid in p_tag_ids if tid in tag_lookup]
        p["tag_ids"] = p_tag_ids
        p["category"] = cat_lookup.get(p.get("category_id")) if p.get("category_id") else None
        enriched.append(p)

    return {"prompts": enriched, "total": total}

@api_router.get("/prompts/{prompt_id}")
async def get_prompt(prompt_id: str):
    prompt = await db.prompts.find_one({"id": prompt_id}, {"_id": 0})
    if not prompt:
        raise HTTPException(404, "Prompt not found")
    return await enrich_prompt(prompt)

@api_router.post("/prompts")
async def create_prompt(data: PromptCreate):
    now = now_iso()
    doc = {
        "id": gen_id(),
        "title": data.title,
        "content": data.content,
        "notes": data.notes or "",
        "reference_link": data.reference_link or "",
        "category_id": data.category_id,
        "is_favorite": data.is_favorite,
        "created_at": now,
        "updated_at": now
    }
    await db.prompts.insert_one(doc)
    prompt = clean_doc(doc)

    # Save tags
    for tag_id in data.tag_ids:
        await db.prompt_tags.insert_one({"prompt_id": prompt["id"], "tag_id": tag_id})

    # Create version history entry
    await db.prompt_history.insert_one({
        "id": gen_id(),
        "prompt_id": prompt["id"],
        "title": prompt["title"],
        "content": prompt["content"],
        "notes": prompt.get("notes", ""),
        "changed_at": now,
        "change_type": "create"
    })

    return await enrich_prompt(prompt)

@api_router.put("/prompts/{prompt_id}")
async def update_prompt(prompt_id: str, data: PromptUpdate):
    existing = await db.prompts.find_one({"id": prompt_id}, {"_id": 0})
    if not existing:
        raise HTTPException(404, "Prompt not found")

    update = {}
    raw = data.model_dump()
    tag_ids = raw.pop("tag_ids", None)

    for k, v in raw.items():
        if v is not None:
            update[k] = v
    update["updated_at"] = now_iso()

    # Check if title or content changed for version history
    title_changed = "title" in update and update["title"] != existing.get("title")
    content_changed = "content" in update and update["content"] != existing.get("content")

    if title_changed or content_changed:
        await db.prompt_history.insert_one({
            "id": gen_id(),
            "prompt_id": prompt_id,
            "title": existing["title"],
            "content": existing["content"],
            "notes": existing.get("notes", ""),
            "changed_at": now_iso(),
            "change_type": "update"
        })

    await db.prompts.update_one({"id": prompt_id}, {"$set": update})

    # Update tags if provided
    if tag_ids is not None:
        await db.prompt_tags.delete_many({"prompt_id": prompt_id})
        for tag_id in tag_ids:
            await db.prompt_tags.insert_one({"prompt_id": prompt_id, "tag_id": tag_id})

    result = await db.prompts.find_one({"id": prompt_id}, {"_id": 0})
    return await enrich_prompt(result)

@api_router.delete("/prompts/{prompt_id}")
async def delete_prompt(prompt_id: str):
    await db.prompts.delete_one({"id": prompt_id})
    await db.prompt_tags.delete_many({"prompt_id": prompt_id})
    await db.prompt_history.delete_many({"prompt_id": prompt_id})
    await db.prompt_variations.delete_many({"prompt_id": prompt_id})
    return {"ok": True}

@api_router.post("/prompts/{prompt_id}/copy")
async def copy_prompt(prompt_id: str):
    original = await db.prompts.find_one({"id": prompt_id}, {"_id": 0})
    if not original:
        raise HTTPException(404, "Prompt not found")

    now = now_iso()
    new_id = gen_id()
    new_doc = {
        **original,
        "id": new_id,
        "title": f"{original['title']} (Copy)",
        "created_at": now,
        "updated_at": now,
        "is_favorite": False
    }
    await db.prompts.insert_one(new_doc)

    # Copy tags
    tags = await db.prompt_tags.find({"prompt_id": prompt_id}, {"_id": 0}).to_list(100)
    for t in tags:
        await db.prompt_tags.insert_one({"prompt_id": new_id, "tag_id": t["tag_id"]})

    result = clean_doc(new_doc)
    return await enrich_prompt(result)

@api_router.patch("/prompts/{prompt_id}/favorite")
async def toggle_favorite(prompt_id: str):
    prompt = await db.prompts.find_one({"id": prompt_id}, {"_id": 0})
    if not prompt:
        raise HTTPException(404, "Prompt not found")
    new_val = not prompt.get("is_favorite", False)
    await db.prompts.update_one({"id": prompt_id}, {"$set": {"is_favorite": new_val, "updated_at": now_iso()}})
    result = await db.prompts.find_one({"id": prompt_id}, {"_id": 0})
    return await enrich_prompt(result)

# ─── Search ───

@api_router.get("/search")
async def search_prompts(q: str = ""):
    if not q.strip():
        return {"prompts": [], "categories": [], "tags": []}

    regex = {"$regex": q, "$options": "i"}

    prompts = await db.prompts.find(
        {"$or": [{"title": regex}, {"content": regex}, {"notes": regex}]},
        {"_id": 0}
    ).limit(50).to_list(50)

    enriched = []
    for p in prompts:
        enriched.append(await enrich_prompt(p))

    categories = await db.categories.find({"name": regex}, {"_id": 0}).to_list(20)
    tags = await db.tags.find({"name": regex}, {"_id": 0}).to_list(20)

    return {"prompts": enriched, "categories": categories, "tags": tags}

# ─── Variations ───

@api_router.get("/prompts/{prompt_id}/variations")
async def list_variations(prompt_id: str):
    variations = await db.prompt_variations.find({"prompt_id": prompt_id}, {"_id": 0}).to_list(100)
    return variations

@api_router.post("/prompts/{prompt_id}/variations")
async def create_variation(prompt_id: str, data: VariationCreate):
    doc = {
        "id": gen_id(),
        "prompt_id": prompt_id,
        "variation_name": data.variation_name,
        "content": data.content,
        "created_at": now_iso()
    }
    await db.prompt_variations.insert_one(doc)
    return clean_doc(doc)

@api_router.put("/variations/{variation_id}")
async def update_variation(variation_id: str, data: VariationUpdate):
    update = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(400, "No fields to update")
    result = await db.prompt_variations.find_one_and_update(
        {"id": variation_id}, {"$set": update}, return_document=True
    )
    if not result:
        raise HTTPException(404, "Variation not found")
    return clean_doc(result)

@api_router.delete("/variations/{variation_id}")
async def delete_variation(variation_id: str):
    await db.prompt_variations.delete_one({"id": variation_id})
    return {"ok": True}

# ─── Version History ───

@api_router.get("/prompts/{prompt_id}/history")
async def get_history(prompt_id: str):
    history = await db.prompt_history.find(
        {"prompt_id": prompt_id}, {"_id": 0}
    ).sort("changed_at", -1).to_list(100)
    return history

@api_router.post("/prompts/{prompt_id}/restore/{history_id}")
async def restore_version(prompt_id: str, history_id: str):
    hist = await db.prompt_history.find_one({"id": history_id}, {"_id": 0})
    if not hist:
        raise HTTPException(404, "History entry not found")

    current = await db.prompts.find_one({"id": prompt_id}, {"_id": 0})
    if not current:
        raise HTTPException(404, "Prompt not found")

    # Save current as history before restore
    await db.prompt_history.insert_one({
        "id": gen_id(),
        "prompt_id": prompt_id,
        "title": current["title"],
        "content": current["content"],
        "notes": current.get("notes", ""),
        "changed_at": now_iso(),
        "change_type": "update"
    })

    now = now_iso()
    await db.prompts.update_one({"id": prompt_id}, {"$set": {
        "title": hist["title"],
        "content": hist["content"],
        "notes": hist.get("notes", ""),
        "updated_at": now
    }})

    # Record restore event
    await db.prompt_history.insert_one({
        "id": gen_id(),
        "prompt_id": prompt_id,
        "title": hist["title"],
        "content": hist["content"],
        "notes": hist.get("notes", ""),
        "changed_at": now,
        "change_type": "restore"
    })

    result = await db.prompts.find_one({"id": prompt_id}, {"_id": 0})
    return await enrich_prompt(result)

# ─── Export / Import ───

@api_router.get("/export/all")
async def export_all(format: str = "json"):
    prompts = await db.prompts.find({}, {"_id": 0}).to_list(10000)
    categories = await db.categories.find({}, {"_id": 0}).to_list(1000)
    tags = await db.tags.find({}, {"_id": 0}).to_list(1000)
    prompt_tags = await db.prompt_tags.find({}, {"_id": 0}).to_list(10000)
    variations = await db.prompt_variations.find({}, {"_id": 0}).to_list(10000)
    history = await db.prompt_history.find({}, {"_id": 0}).to_list(10000)

    if format == "json":
        data = {
            "exportDate": now_iso(),
            "version": "1.0",
            "data": {
                "prompts": prompts,
                "categories": categories,
                "tags": tags,
                "prompt_tags": prompt_tags,
                "variations": variations,
                "history": history
            }
        }
        content = json.dumps(data, indent=2, default=str)
        return StreamingResponse(
            io.BytesIO(content.encode()),
            media_type="application/json",
            headers={"Content-Disposition": "attachment; filename=prompt-store-backup.json"}
        )

    elif format == "csv":
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["id", "title", "content", "notes", "reference_link", "category_id", "is_favorite", "created_at", "updated_at"])
        for p in prompts:
            writer.writerow([
                p.get("id"), p.get("title"), p.get("content"), p.get("notes"),
                p.get("reference_link"), p.get("category_id"), p.get("is_favorite"),
                p.get("created_at"), p.get("updated_at")
            ])
        content = output.getvalue()
        return StreamingResponse(
            io.BytesIO(content.encode()),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=prompt-store-backup.csv"}
        )

    elif format == "markdown":
        lines = ["# Prompt Store Backup\n", f"*Exported: {now_iso()}*\n\n---\n"]
        for p in prompts:
            lines.append(f"## {p.get('title', 'Untitled')}\n")
            if p.get("notes"):
                lines.append(f"*Notes: {p['notes']}*\n")
            if p.get("reference_link"):
                lines.append(f"[Reference]({p['reference_link']})\n")
            lines.append(f"\n```\n{p.get('content', '')}\n```\n")
            lines.append(f"\n---\n")
        content = "\n".join(lines)
        return StreamingResponse(
            io.BytesIO(content.encode()),
            media_type="text/markdown",
            headers={"Content-Disposition": "attachment; filename=prompt-store-backup.md"}
        )

    raise HTTPException(400, "Unsupported format. Use json, csv, or markdown.")

@api_router.get("/export/category/{cat_id}")
async def export_category(cat_id: str, format: str = "json"):
    prompts = await db.prompts.find({"category_id": cat_id}, {"_id": 0}).to_list(10000)
    cat = await db.categories.find_one({"id": cat_id}, {"_id": 0})
    cat_name = cat["name"] if cat else "unknown"

    if format == "json":
        data = {"exportDate": now_iso(), "category": cat, "prompts": prompts}
        content = json.dumps(data, indent=2, default=str)
        return StreamingResponse(
            io.BytesIO(content.encode()),
            media_type="application/json",
            headers={"Content-Disposition": f"attachment; filename={cat_name}-prompts.json"}
        )
    raise HTTPException(400, "Only JSON export supported for category export.")

@api_router.post("/import")
async def import_data(file: UploadFile = File(...)):
    content = await file.read()
    try:
        data = json.loads(content)
    except json.JSONDecodeError:
        raise HTTPException(400, "Invalid JSON file")

    imported = data.get("data", data)

    if "categories" in imported:
        for cat in imported["categories"]:
            cat.pop("_id", None)
            await db.categories.update_one({"id": cat["id"]}, {"$set": cat}, upsert=True)

    if "tags" in imported:
        for tag in imported["tags"]:
            tag.pop("_id", None)
            await db.tags.update_one({"id": tag["id"]}, {"$set": tag}, upsert=True)

    if "prompts" in imported:
        for p in imported["prompts"]:
            p.pop("_id", None)
            p.pop("tags", None)
            p.pop("tag_ids", None)
            p.pop("category", None)
            await db.prompts.update_one({"id": p["id"]}, {"$set": p}, upsert=True)

    if "prompt_tags" in imported:
        for pt in imported["prompt_tags"]:
            pt.pop("_id", None)
            await db.prompt_tags.update_one(
                {"prompt_id": pt["prompt_id"], "tag_id": pt["tag_id"]},
                {"$set": pt}, upsert=True
            )

    if "variations" in imported:
        for v in imported["variations"]:
            v.pop("_id", None)
            await db.prompt_variations.update_one({"id": v["id"]}, {"$set": v}, upsert=True)

    return {"ok": True, "message": "Data imported successfully"}

# ─── Seed Data ───

@api_router.post("/seed")
async def seed_data():
    existing = await db.prompts.count_documents({})
    if existing > 0:
        return {"ok": True, "message": "Data already seeded", "count": existing}

    categories = [
        {"id": gen_id(), "name": "Coding", "color": "#3B82F6", "icon": "code", "parent_id": None, "sort_order": 0, "created_at": now_iso()},
        {"id": gen_id(), "name": "Writing", "color": "#22C55E", "icon": "pen-line", "parent_id": None, "sort_order": 1, "created_at": now_iso()},
        {"id": gen_id(), "name": "AI Art", "color": "#F59E0B", "icon": "palette", "parent_id": None, "sort_order": 2, "created_at": now_iso()},
        {"id": gen_id(), "name": "Business", "color": "#EF4444", "icon": "briefcase", "parent_id": None, "sort_order": 3, "created_at": now_iso()},
        {"id": gen_id(), "name": "Marketing", "color": "#EC4899", "icon": "megaphone", "parent_id": None, "sort_order": 4, "created_at": now_iso()},
        {"id": gen_id(), "name": "Education", "color": "#8B5CF6", "icon": "graduation-cap", "parent_id": None, "sort_order": 5, "created_at": now_iso()},
    ]
    for c in categories:
        await db.categories.insert_one(c)

    cat_map = {c["name"]: c["id"] for c in categories}

    tags_data = [
        {"id": gen_id(), "name": "GPT-4", "color": "#10B981"},
        {"id": gen_id(), "name": "Claude", "color": "#8B5CF6"},
        {"id": gen_id(), "name": "Midjourney", "color": "#F59E0B"},
        {"id": gen_id(), "name": "DALL-E", "color": "#3B82F6"},
        {"id": gen_id(), "name": "Copywriting", "color": "#EC4899"},
        {"id": gen_id(), "name": "Python", "color": "#22C55E"},
        {"id": gen_id(), "name": "JavaScript", "color": "#EAB308"},
        {"id": gen_id(), "name": "React", "color": "#06B6D4"},
        {"id": gen_id(), "name": "System Prompt", "color": "#F97316"},
        {"id": gen_id(), "name": "Creative", "color": "#A855F7"},
        {"id": gen_id(), "name": "Technical", "color": "#6366F1"},
        {"id": gen_id(), "name": "SEO", "color": "#14B8A6"},
    ]
    for t in tags_data:
        await db.tags.insert_one(t)

    tag_map = {t["name"]: t["id"] for t in tags_data}

    prompts_data = [
        {"title": "Senior Python Code Reviewer", "content": "You are a senior Python developer performing a thorough code review. Analyze the provided code for:\n\n1. **Bugs and Logic Errors**: Identify any potential runtime errors, off-by-one errors, or incorrect logic\n2. **Performance**: Flag N+1 queries, unnecessary loops, or memory inefficiencies\n3. **Security**: Check for SQL injection, XSS, insecure deserialization, or hardcoded secrets\n4. **Best Practices**: Suggest improvements following PEP 8, type hints, and SOLID principles\n5. **Testing**: Recommend test cases that should be written\n\nFormat your review as:\n- **Critical**: Must fix before merge\n- **Warning**: Should fix, potential issues\n- **Suggestion**: Nice to have improvements\n\nProvide specific line references and corrected code snippets.", "notes": "Use with any Python code for thorough review", "category": "Coding", "tags": ["GPT-4", "Python", "Technical"], "is_favorite": True},
        {"title": "React Component Generator", "content": "Generate a production-ready React component based on the following requirements:\n\n**Component Name**: [NAME]\n**Purpose**: [DESCRIPTION]\n\nRequirements:\n- Use TypeScript with proper interfaces/types\n- Implement with React hooks (useState, useEffect, useMemo as needed)\n- Include proper error boundaries and loading states\n- Add accessibility attributes (aria-labels, roles, keyboard navigation)\n- Use CSS modules or Tailwind CSS for styling\n- Include JSDoc comments for complex logic\n- Add data-testid attributes for testing\n- Handle edge cases (empty states, error states, loading)\n\nOutput structure:\n1. Component file with full implementation\n2. Types/interfaces file\n3. Basic test file with key test cases\n4. Usage example", "notes": "Great for scaffolding new components quickly", "category": "Coding", "tags": ["GPT-4", "React", "JavaScript"], "is_favorite": True},
        {"title": "API Documentation Writer", "content": "Write comprehensive API documentation for the following endpoint:\n\n**Endpoint**: [METHOD] [URL]\n**Description**: [WHAT IT DOES]\n\nGenerate documentation including:\n\n## Overview\nBrief description of the endpoint's purpose and when to use it.\n\n## Request\n- **URL**: Full URL with path parameters\n- **Method**: HTTP method\n- **Headers**: Required headers with examples\n- **Query Parameters**: Table with name, type, required, description\n- **Request Body**: JSON schema with field descriptions\n\n## Response\n- **Success (200)**: Example response with field descriptions\n- **Error Responses**: Common error codes with examples\n\n## Examples\n- cURL command\n- JavaScript fetch\n- Python requests\n\n## Rate Limiting\nDocument any rate limits that apply.\n\n## Changelog\nNote any recent changes to this endpoint.", "notes": "Produces OpenAPI-style docs", "category": "Coding", "tags": ["Technical", "GPT-4"], "is_favorite": False},
        {"title": "Blog Post Outline Generator", "content": "Create a comprehensive blog post outline on the topic: [TOPIC]\n\nTarget audience: [AUDIENCE]\nTone: [TONE - professional/casual/academic]\nTarget length: [WORD COUNT]\n\nGenerate:\n\n1. **Title Options** (5 variations, including one with a number, one question, one how-to)\n2. **Meta Description** (155 characters max, keyword-optimized)\n3. **Hook/Introduction** (emotional or statistical opening)\n4. **Main Sections** (H2 headings with 2-3 H3 sub-points each)\n5. **Key Takeaways** (bullet points for a summary box)\n6. **Call to Action** (contextual CTA relevant to the topic)\n7. **Internal Linking Suggestions** (topics to link to)\n8. **SEO Keywords** (primary, secondary, and long-tail)\n\nEach section should include a brief note on what content to include and any data/examples to reference.", "notes": "Works well for content marketing teams", "category": "Writing", "tags": ["Copywriting", "Creative", "SEO"], "is_favorite": True},
        {"title": "Email Sequence Architect", "content": "Design a [NUMBER]-email sequence for [PRODUCT/SERVICE] targeting [AUDIENCE].\n\nGoal: [GOAL - onboarding/nurture/sales/re-engagement]\n\nFor each email, provide:\n\n### Email [N]: [Name]\n- **Subject Line**: (A/B test options)\n- **Preview Text**: (40 chars)\n- **Send Timing**: Days after trigger\n- **Segment**: Who receives this\n- **Goal**: What this email should achieve\n- **Body Copy**: Full email text\n- **CTA**: Button text and destination\n- **Personalization**: Dynamic fields to use\n\nAlso include:\n- **Sequence Flow Diagram**: Visual representation of triggers and branches\n- **Success Metrics**: KPIs for each email\n- **A/B Testing Plan**: What to test and expected impact", "notes": "For drip campaigns and automated sequences", "category": "Marketing", "tags": ["Copywriting", "GPT-4"], "is_favorite": False},
        {"title": "Cinematic Scene Description", "content": "Create a detailed image generation prompt for the following scene:\n\n**Scene**: [DESCRIPTION]\n**Style**: [photorealistic/oil painting/anime/watercolor/3D render]\n**Mood**: [dramatic/serene/mysterious/joyful]\n**Time of Day**: [dawn/noon/golden hour/night]\n\nGenerate a prompt following this structure:\n\n[Subject description with specific details], [action or pose], [clothing/texture details], [environment description], [lighting conditions with specific color temperatures], [camera angle and lens (e.g., 85mm f/1.4, wide-angle 24mm)], [atmospheric effects (fog, rain, dust particles)], [color palette (warm amber tones, cool blue shadows)], [art style reference (in the style of...)], [quality modifiers (8K, hyperdetailed, volumetric lighting)]\n\nAlso provide:\n- Negative prompt (what to exclude)\n- Recommended settings (steps, CFG scale, sampler)\n- 3 variations with different moods", "notes": "Optimized for Midjourney and Stable Diffusion", "category": "AI Art", "tags": ["Midjourney", "DALL-E", "Creative"], "is_favorite": True},
        {"title": "Product Description Optimizer", "content": "Write a compelling product description for:\n\n**Product**: [NAME]\n**Category**: [TYPE]\n**Price Point**: [PRICE]\n**Target Customer**: [WHO]\n**Key Features**: [LIST]\n**Unique Selling Proposition**: [USP]\n\nGenerate:\n\n1. **Headline** (benefit-driven, 8-12 words)\n2. **Subheadline** (addresses main pain point)\n3. **Short Description** (50 words for product cards)\n4. **Full Description** (200-300 words with sensory language)\n5. **Feature-Benefit Pairs** (translate features into customer benefits)\n6. **Social Proof Hook** (placeholder for reviews/stats)\n7. **FAQ Section** (5 common questions with concise answers)\n8. **SEO Product Schema** (structured data markup)\n\nTone: Premium but approachable. Use power words. Create urgency without being pushy.", "notes": "E-commerce optimization prompt", "category": "Business", "tags": ["Copywriting", "SEO"], "is_favorite": False},
        {"title": "Lesson Plan Creator", "content": "Design a complete lesson plan for:\n\n**Subject**: [SUBJECT]\n**Topic**: [SPECIFIC TOPIC]\n**Grade Level**: [LEVEL]\n**Duration**: [TIME]\n**Learning Objectives**: [WHAT STUDENTS WILL KNOW/DO]\n\nInclude:\n\n### Lesson Structure\n1. **Hook/Warm-up** (5 min): Engaging opener to capture attention\n2. **Direct Instruction** (15 min): Core concept explanation with analogies\n3. **Guided Practice** (10 min): Teacher-led examples with scaffolding\n4. **Independent Practice** (15 min): Student application activities\n5. **Assessment** (5 min): Quick formative assessment\n6. **Closure** (5 min): Summarize and connect to next lesson\n\n### Materials Needed\n### Differentiation Strategies\n- Advanced learners: Extension activities\n- Struggling learners: Simplified version and visual aids\n- ELL students: Vocabulary support and graphic organizers\n\n### Assessment Rubric\nCreate a simple 4-point rubric for the main activity.", "notes": "Adaptable for any grade level and subject", "category": "Education", "tags": ["GPT-4", "Creative"], "is_favorite": False},
        {"title": "Git Commit Message Writer", "content": "Generate a well-structured git commit message following the Conventional Commits specification.\n\n**Changes Made**: [DESCRIBE CHANGES]\n\nFormat:\n```\n<type>(<scope>): <subject>\n\n<body>\n\n<footer>\n```\n\nTypes: feat, fix, docs, style, refactor, perf, test, build, ci, chore\n\nRules:\n- Subject line: imperative mood, no period, max 50 chars\n- Body: wrap at 72 chars, explain WHAT and WHY (not HOW)\n- Footer: reference issues (Closes #123, Fixes #456)\n\nProvide:\n1. The commit message\n2. If the change is large, suggest how to break it into atomic commits\n3. Suggest any related changes that should be in separate commits", "notes": "Enforces conventional commit standards", "category": "Coding", "tags": ["Technical", "GPT-4"], "is_favorite": False},
        {"title": "Character Design Brief for AI Art", "content": "Create a detailed character design brief for AI image generation:\n\n**Character Name**: [NAME]\n**Role**: [hero/villain/companion/NPC]\n**Setting**: [fantasy/sci-fi/modern/historical]\n**Age Appearance**: [AGE]\n**Gender**: [GENDER]\n\nGenerate a comprehensive design document:\n\n### Physical Description\n- Build and posture\n- Facial features (specific, not generic)\n- Hair style and color\n- Distinguishing marks (scars, tattoos, birthmarks)\n\n### Outfit Design\n- Primary outfit with material descriptions\n- Color scheme (primary, secondary, accent)\n- Accessories and weapons\n- Cultural/era influences\n\n### Expression Sheet Prompts\nGenerate 4 prompts for different expressions:\n1. Neutral/default pose\n2. Action/combat pose\n3. Emotional moment\n4. Full body turnaround\n\nEach prompt optimized for [Midjourney/DALL-E/Stable Diffusion]", "notes": "For game art and illustration projects", "category": "AI Art", "tags": ["Midjourney", "DALL-E", "Creative"], "is_favorite": True},
        {"title": "Startup Pitch Deck Script", "content": "Write a compelling pitch deck script for:\n\n**Startup Name**: [NAME]\n**Industry**: [INDUSTRY]\n**Stage**: [pre-seed/seed/Series A]\n**Ask**: [AMOUNT]\n\nGenerate slide-by-slide speaker notes:\n\n### Slide 1: Hook (30 sec)\nOpen with a surprising statistic or story\n\n### Slide 2: Problem (45 sec)\nPain point with specific examples and market data\n\n### Slide 3: Solution (45 sec)\nProduct demo narrative, key features\n\n### Slide 4: Market Size (30 sec)\nTAM, SAM, SOM with credible sources\n\n### Slide 5: Business Model (30 sec)\nRevenue streams, pricing, unit economics\n\n### Slide 6: Traction (30 sec)\nKey metrics, growth rate, notable customers\n\n### Slide 7: Competition (30 sec)\nPositioning matrix, unfair advantage\n\n### Slide 8: Team (30 sec)\nKey hires and relevant experience\n\n### Slide 9: Ask & Use of Funds (30 sec)\nSpecific allocation and 18-month milestones\n\n### Slide 10: Vision (15 sec)\nCompelling closing statement\n\nTotal: ~5 minutes. Include transition phrases between slides.", "notes": "For investor presentations", "category": "Business", "tags": ["GPT-4", "Creative"], "is_favorite": False},
        {"title": "SQL Query Optimizer", "content": "Analyze and optimize the following SQL query for performance:\n\n```sql\n[PASTE QUERY HERE]\n```\n\n**Database**: [PostgreSQL/MySQL/SQLite]\n**Table sizes**: [approximate row counts]\n**Current execution time**: [if known]\n\nProvide:\n\n1. **Analysis**\n   - Identify bottlenecks (full table scans, missing indexes, cartesian joins)\n   - Explain the execution plan in plain English\n\n2. **Optimized Query**\n   - Rewritten query with improvements\n   - Explain each change and expected impact\n\n3. **Index Recommendations**\n   - Specific CREATE INDEX statements\n   - Composite index suggestions\n   - Index maintenance considerations\n\n4. **Alternative Approaches**\n   - CTEs vs subqueries vs temp tables\n   - Denormalization opportunities\n   - Caching strategies\n\n5. **Estimated Improvement**\n   - Expected speedup with reasoning", "notes": "Works with PostgreSQL, MySQL, and SQLite", "category": "Coding", "tags": ["Technical", "GPT-4"], "is_favorite": True},
        {"title": "Social Media Content Calendar", "content": "Create a [DURATION]-week social media content calendar for:\n\n**Brand**: [NAME]\n**Industry**: [TYPE]\n**Platforms**: [Instagram/Twitter/LinkedIn/TikTok]\n**Posting Frequency**: [posts per platform per week]\n**Goals**: [awareness/engagement/conversions]\n\nFor each post, include:\n- **Date & Time**: Optimal posting time for the platform\n- **Platform**: Where to post\n- **Content Type**: carousel/reel/story/thread/article\n- **Caption**: Full copy with hashtags\n- **Visual Direction**: Description for design team\n- **CTA**: What action to drive\n- **Content Pillar**: Which brand pillar it serves\n\nAlso provide:\n- **Theme Days**: Recurring content themes (e.g., Tip Tuesday)\n- **Trending Hooks**: Current trends to leverage\n- **Engagement Strategy**: Comment response templates\n- **Analytics Check-in Points**: When to review and adjust", "notes": "Customizable for any brand or platform mix", "category": "Marketing", "tags": ["Copywriting", "Creative", "SEO"], "is_favorite": False},
        {"title": "Debug Assistant System Prompt", "content": "You are an expert debugging assistant. When the user shares an error or bug, follow this systematic approach:\n\n## Step 1: Understand\n- Restate the error in plain English\n- Identify the error type (syntax, runtime, logic, configuration)\n- Ask for missing context if needed (stack trace, OS, versions)\n\n## Step 2: Diagnose\n- List the most likely causes (ranked by probability)\n- For each cause, explain WHY it could trigger this specific error\n- Identify any red herrings in the error message\n\n## Step 3: Fix\n- Provide the specific fix with code changes\n- Explain what the fix does and why it works\n- If there are multiple possible fixes, list them with trade-offs\n\n## Step 4: Prevent\n- Suggest how to prevent this type of error in the future\n- Recommend relevant linting rules, type checks, or tests\n- If applicable, suggest architectural changes\n\n## Rules\n- Never guess. If unsure, say so and explain what additional info would help\n- Always show the minimal change needed — don't refactor unrelated code\n- Include the relevant documentation link when referencing APIs", "notes": "Great as a system prompt for coding assistants", "category": "Coding", "tags": ["System Prompt", "GPT-4", "Claude"], "is_favorite": True},
        {"title": "User Persona Generator", "content": "Create a detailed user persona for:\n\n**Product**: [PRODUCT/SERVICE]\n**Market**: [B2B/B2C/B2B2C]\n**Segment**: [TARGET SEGMENT]\n\nGenerate a complete persona document:\n\n### Demographics\n- Name, age, location, job title\n- Income range, education level\n- Family situation\n\n### Psychographics\n- Values and beliefs\n- Personality traits (Big Five)\n- Lifestyle and hobbies\n- Media consumption habits\n\n### Professional Life\n- Daily routine\n- Tools and software used\n- Decision-making process\n- Key performance metrics\n\n### Pain Points\n- Top 3 frustrations (ranked)\n- Current workarounds\n- Cost of the problem (time/money)\n\n### Goals\n- Short-term (this quarter)\n- Long-term (this year)\n- Aspirational (dream state)\n\n### Buying Behavior\n- How they discover new products\n- Decision criteria (ranked)\n- Objections and concerns\n- Budget authority\n\n### Quote\nA fictional quote that captures their core motivation.\n\n### Scenario\nA day-in-the-life story showing how they encounter and solve the problem your product addresses.", "notes": "For product teams and UX researchers", "category": "Business", "tags": ["GPT-4", "Creative"], "is_favorite": False},
        {"title": "Interactive Quiz Builder", "content": "Create an engaging quiz for educational purposes:\n\n**Subject**: [SUBJECT]\n**Topic**: [TOPIC]\n**Level**: [beginner/intermediate/advanced]\n**Number of Questions**: [COUNT]\n**Format**: [multiple choice/true-false/fill-in-blank/mixed]\n\nFor each question:\n\n1. **Question**: Clear, unambiguous phrasing\n2. **Options**: (for MC) 4 choices with plausible distractors\n3. **Correct Answer**: Highlighted\n4. **Explanation**: Why this answer is correct AND why others are wrong\n5. **Difficulty**: Easy/Medium/Hard\n6. **Bloom's Level**: Remember/Understand/Apply/Analyze/Evaluate/Create\n7. **Hint**: A gentle nudge without giving away the answer\n\nAlso include:\n- **Scoring Guide**: Points per question, grade thresholds\n- **Learning Objectives Mapped**: Which questions test which objectives\n- **Follow-up Resources**: Links or topics for further study per question", "notes": "Great for creating study materials and assessments", "category": "Education", "tags": ["Creative", "GPT-4"], "is_favorite": False},
        {"title": "Brand Voice Guidelines Writer", "content": "Develop comprehensive brand voice guidelines for:\n\n**Brand**: [NAME]\n**Industry**: [INDUSTRY]\n**Target Audience**: [AUDIENCE]\n**Brand Personality**: [3-5 adjectives]\n\nCreate a brand voice document:\n\n### Voice Attributes\nFor each attribute, provide:\n- **Definition**: What it means for this brand\n- **Do**: Examples of how to express it\n- **Don't**: What to avoid\n- **Scale**: Where on the spectrum (e.g., formal ←→ casual: 3/5)\n\n### Tone Variations\nHow the voice adapts across situations:\n- **Celebrating**: (product launches, milestones)\n- **Informing**: (blog posts, documentation)\n- **Apologizing**: (outages, mistakes)\n- **Selling**: (ads, landing pages)\n- **Supporting**: (help docs, customer service)\n\n### Writing Rules\n- Sentence length guidelines\n- Vocabulary preferences (words to use/avoid)\n- Grammar preferences (Oxford comma, contractions, etc.)\n- Formatting conventions\n\n### Examples\nRewrite these generic sentences in the brand's voice:\n1. \"Our product is now available\"\n2. \"Sorry for the inconvenience\"\n3. \"Click here to learn more\"\n4. \"Thank you for your purchase\"", "notes": "For marketing teams establishing brand consistency", "category": "Marketing", "tags": ["Copywriting", "GPT-4"], "is_favorite": False},
        {"title": "Architecture Design Doc Template", "content": "Write a technical architecture document for:\n\n**System Name**: [NAME]\n**Purpose**: [WHAT IT DOES]\n**Scale**: [expected users/requests]\n\n## 1. Overview\nHigh-level description of the system and its place in the broader architecture.\n\n## 2. Goals & Non-Goals\n**Goals**:\n- [Specific, measurable goals]\n\n**Non-Goals**:\n- [Explicitly out of scope items]\n\n## 3. System Architecture\n- Component diagram\n- Data flow description\n- Integration points with external systems\n\n## 4. Data Model\n- Entity relationship descriptions\n- Key schemas/tables\n- Data lifecycle (creation, updates, deletion, archival)\n\n## 5. API Design\n- Key endpoints with request/response schemas\n- Authentication/authorization approach\n- Rate limiting strategy\n\n## 6. Infrastructure\n- Deployment architecture\n- Scaling strategy (horizontal/vertical)\n- Monitoring and alerting plan\n\n## 7. Security Considerations\n- Threat model\n- Data encryption approach\n- Access control\n\n## 8. Trade-offs & Alternatives\n- Decisions made with reasoning\n- Alternatives considered and why rejected\n\n## 9. Rollout Plan\n- Migration strategy\n- Feature flags\n- Rollback plan", "notes": "Standard design doc for engineering teams", "category": "Coding", "tags": ["Technical", "System Prompt"], "is_favorite": False},
        {"title": "Midjourney Landscape Generator", "content": "Create breathtaking landscape prompts for Midjourney:\n\n**Environment**: [forest/ocean/desert/mountain/urban/fantasy]\n**Season**: [spring/summer/autumn/winter]\n**Weather**: [clear/stormy/foggy/snowy]\n**Time**: [sunrise/midday/golden_hour/blue_hour/night]\n\nPrompt Formula:\n[Environment type] landscape, [specific geological features], [vegetation details], [water elements if any], [sky description with cloud types], [lighting - direction, color temperature, intensity], [atmospheric effects - god rays, mist, particles], [foreground elements for depth], [color grading - specific palette], cinematic composition, [aspect ratio], [quality tags]\n\n--ar 16:9 --v 6 --style raw --s 750\n\nGenerate 5 variations:\n1. Photorealistic (National Geographic style)\n2. Fantasy/ethereal (concept art style)\n3. Minimalist (clean, simple)\n4. Dramatic (extreme weather/lighting)\n5. Peaceful/zen (meditation-worthy)", "notes": "Produces stunning landscape images every time", "category": "AI Art", "tags": ["Midjourney", "Creative"], "is_favorite": True},
        {"title": "Data Analysis Interpreter", "content": "You are a senior data analyst. When given data or a dataset description, provide:\n\n## Initial Assessment\n- Data shape and types\n- Missing values and anomalies\n- Key statistical summaries\n\n## Analysis Framework\n1. **Descriptive**: What happened? (distributions, trends, patterns)\n2. **Diagnostic**: Why did it happen? (correlations, segmentation)\n3. **Predictive**: What might happen? (trend extrapolation, seasonality)\n4. **Prescriptive**: What should we do? (actionable recommendations)\n\n## Visualizations\nFor each insight, suggest the most appropriate chart type and explain why:\n- Bar/Column: Comparisons\n- Line: Trends over time\n- Scatter: Relationships\n- Heatmap: Correlations\n- Funnel: Conversion stages\n\n## Python Code\nProvide pandas/matplotlib/seaborn code for each analysis step.\n\n## Executive Summary\nTranslate findings into business language:\n- 3 key insights\n- 2 recommendations\n- 1 risk to monitor\n\nAlways state assumptions and limitations of the analysis.", "notes": "For data science and business intelligence work", "category": "Business", "tags": ["Python", "Technical", "GPT-4"], "is_favorite": False},
    ]

    for p in prompts_data:
        now = now_iso()
        cat_name = p.pop("category")
        tag_names = p.pop("tags")
        is_fav = p.pop("is_favorite", False)

        doc = {
            "id": gen_id(),
            "title": p["title"],
            "content": p["content"],
            "notes": p.get("notes", ""),
            "reference_link": p.get("reference_link", ""),
            "category_id": cat_map.get(cat_name),
            "is_favorite": is_fav,
            "created_at": now,
            "updated_at": now
        }
        await db.prompts.insert_one(doc)

        for tn in tag_names:
            tid = tag_map.get(tn)
            if tid:
                await db.prompt_tags.insert_one({"prompt_id": doc["id"], "tag_id": tid})

        # Create initial history
        await db.prompt_history.insert_one({
            "id": gen_id(),
            "prompt_id": doc["id"],
            "title": doc["title"],
            "content": doc["content"],
            "notes": doc.get("notes", ""),
            "changed_at": now,
            "change_type": "create"
        })

    return {"ok": True, "message": f"Seeded {len(prompts_data)} prompts, {len(categories)} categories, {len(tags_data)} tags"}

# ─── Bulk Operations ───

class BulkIds(BaseModel):
    ids: List[str]

class BulkMove(BaseModel):
    ids: List[str]
    category_id: Optional[str] = None

class BulkTag(BaseModel):
    ids: List[str]
    tag_ids: List[str]

@api_router.post("/prompts/bulk/delete")
async def bulk_delete_prompts(data: BulkIds):
    await db.prompts.delete_many({"id": {"$in": data.ids}})
    await db.prompt_tags.delete_many({"prompt_id": {"$in": data.ids}})
    await db.prompt_history.delete_many({"prompt_id": {"$in": data.ids}})
    await db.prompt_variations.delete_many({"prompt_id": {"$in": data.ids}})
    return {"ok": True, "deleted": len(data.ids)}

@api_router.post("/prompts/bulk/move")
async def bulk_move_prompts(data: BulkMove):
    from pymongo import UpdateOne
    ops = [UpdateOne({"id": pid}, {"$set": {"category_id": data.category_id, "updated_at": now_iso()}}) for pid in data.ids]
    if ops:
        await db.prompts.bulk_write(ops)
    return {"ok": True, "moved": len(data.ids)}

@api_router.post("/prompts/bulk/tag")
async def bulk_tag_prompts(data: BulkTag):
    for pid in data.ids:
        for tid in data.tag_ids:
            existing = await db.prompt_tags.find_one({"prompt_id": pid, "tag_id": tid})
            if not existing:
                await db.prompt_tags.insert_one({"prompt_id": pid, "tag_id": tid})
    return {"ok": True, "tagged": len(data.ids)}

@api_router.post("/prompts/bulk/favorite")
async def bulk_favorite_prompts(data: BulkIds):
    from pymongo import UpdateOne
    ops = [UpdateOne({"id": pid}, {"$set": {"is_favorite": True, "updated_at": now_iso()}}) for pid in data.ids]
    if ops:
        await db.prompts.bulk_write(ops)
    return {"ok": True, "favorited": len(data.ids)}

# ─── Stats ───

@api_router.get("/stats")
async def get_stats():
    total_prompts = await db.prompts.count_documents({})
    total_categories = await db.categories.count_documents({})
    total_tags = await db.tags.count_documents({})
    total_favorites = await db.prompts.count_documents({"is_favorite": True})
    return {
        "total_prompts": total_prompts,
        "total_categories": total_categories,
        "total_tags": total_tags,
        "total_favorites": total_favorites,
    }

# ─── Health ───

@api_router.get("/")
async def root():
    return {"message": "Prompt Store API is running"}

# ─── Setup indexes on startup ───

@app.on_event("startup")
async def startup():
    await db.prompts.create_index("category_id")
    await db.prompts.create_index("is_favorite")
    await db.prompts.create_index("title")
    await db.prompts.create_index("updated_at")
    await db.prompts.create_index([("title", "text"), ("content", "text"), ("notes", "text")])
    await db.prompt_tags.create_index("prompt_id")
    await db.prompt_tags.create_index("tag_id")
    await db.prompt_history.create_index("prompt_id")
    await db.prompt_variations.create_index("prompt_id")
    await db.categories.create_index("sort_order")
    logger.info("MongoDB indexes created")

    # Auto-seed if empty
    count = await db.prompts.count_documents({})
    if count == 0:
        logger.info("Database empty, running seed...")
        await seed_data()
        logger.info("Seed complete")

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
