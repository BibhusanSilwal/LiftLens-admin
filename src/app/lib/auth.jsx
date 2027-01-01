import { cookies } from "next/headers"
import { isFresh, renewSession } from "@/app/lib/session-renewal"

const TOKEN_AGE = 36000 // 10 hours after signing in, they sign in again
export const TOKEN_NAME = "auth-token"
export const TOKEN_REFRESH_NAME = "auth-refresh-token"

/**
 * The access token for a call to the backend, renewed first when it is about to run out (it lasts
 * 15 minutes). For route handlers only: renewing sets cookies, which a page or layout can't do,
 * and the old refresh token stops working. Pages use hasSession().
 */
export async function getToken(){
      const jar = await cookies()
      const token = jar.get(TOKEN_NAME)?.value
      if (isFresh(token)) return token
      const renewed = await renewSession(jar.get(TOKEN_REFRESH_NAME)?.value)
      if (!renewed) return token // the backend answers 401 if it really has run out
      await setToken(renewed.access)
      await setRefreshToken(renewed.refresh)
      return renewed.access
}

/** Is someone signed in? Doesn't renew anything, so it is safe in pages and layouts. */
export async function hasSession(){
      const jar = await cookies()
      return jar.has(TOKEN_NAME) || jar.has(TOKEN_REFRESH_NAME)
}

export async function getRefreshToken(){
      const myAuthToken = (await cookies()).get(TOKEN_REFRESH_NAME) 
      return myAuthToken?.value
}

export async function setToken(authToken){
    // login
    return (await cookies()).set({
      name: TOKEN_NAME,
      value: authToken,
      httpOnly: true, // Limits client-side JS access
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: TOKEN_AGE
    })
}

export async function setRefreshToken(authRefreshToken){
    // login
    return (await cookies()).set({
      name: TOKEN_REFRESH_NAME,
      value: authRefreshToken,
      httpOnly: true, // Limits client-side JS access
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: TOKEN_AGE
    })
}



export async function getUserType(){
      const myUserType = (await cookies()).get("user-type")
      return myUserType?.value
}

export async function setUserType(userType){
    return (await cookies()).set({
      name: "user-type",
      value: userType,
      httpOnly: false,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: TOKEN_AGE
    })
}

export async function getIsAdmin(){
      const myIsAdmin = (await cookies()).get("is-admin")
      return myIsAdmin?.value === "true"
}

export async function setIsAdmin(isAdmin){
    return (await cookies()).set({
      name: "is-admin",
      value: String(isAdmin),
      httpOnly: false,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: TOKEN_AGE
    })
}

export async function deleteToken(){
    // logout
  const cookieStore = await cookies()
  cookieStore.delete(TOKEN_REFRESH_NAME)
  cookieStore.delete(TOKEN_NAME)
  cookieStore.delete("user-type")
  cookieStore.delete("is-admin")

  return true
}