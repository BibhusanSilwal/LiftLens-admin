import { NextResponse } from "next/server";
import { getToken } from "@/app/lib/auth";
import { badPath, safePath } from "@/app/lib/backend-path";

const BACKEND_URL = (process.env.BACKEND_URL || "http://127.0.0.1:8000/api").replace(/\/+$/, "");
const API_PREFIX = "/nutrition"; 

export async function GET(request) {
  try {
    const token = await getToken();
    if (!token) return unauthorized();

    // search, limit, offset, cuisine, category and source are applied by the backend
    const { search } = new URL(request.url);
    const res = await fetch(`${BACKEND_URL}${API_PREFIX}/foods${search}`, {
      headers: { "Authorization": `Bearer ${token}` },
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error("GET error:", error);
    return serverError();
  }
}

export async function POST(request) {
  try {
    const token = await getToken();
    if (!token) return unauthorized();

    const body = await request.json();
    const res = await fetch(`${BACKEND_URL}${API_PREFIX}/foods/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error("POST error:", error);
    return serverError();
  }
}

export async function DELETE(request) {
  try {
    const {searchParams} = new URL(request.url)
    const token = await getToken();
    if (!token) return unauthorized();

    const id = safePath(searchParams.get("id"));
    if (!id) return badPath();

    const url = `${BACKEND_URL}${API_PREFIX}/foods/${id}/`;

    const res = await fetch(url, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });

    if (res.ok) {
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ detail: "Failed to delete" }, { status: res.status });
  } catch (error) {
    console.error("DELETE error:", error);
    return serverError();
  }
}

// Helpers
function unauthorized() {
  return NextResponse.json({ detail: "Authentication required" }, { status: 401 });
}

function serverError() {
  return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
}