import {Router} from "express";

const healthRouter = Router();

router.get("/health", health);

export default healthRouter;
