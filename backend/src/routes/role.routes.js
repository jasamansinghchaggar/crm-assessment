import { Router } from "express"
import { listRolesHandler } from "@/controllers/role.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { authorize } from "@/middleware/authorize.js"

const router = Router()

router.get("/", authenticate, authorize("roles:read"), listRolesHandler)

export default router
