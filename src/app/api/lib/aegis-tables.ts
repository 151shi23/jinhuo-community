/**
 * AEGIS 反作弊系统 - 数据库表结构
 * AEGIS Anti-Cheat System - Database Schema
 * 
 * 注意：表创建逻辑已迁移到 aegis-schema.ts 统一管理
 * 此文件保留以兼容旧代码
 */

// 重新导出统一的表初始化函数
export { ensureAegisTables, checkAegisTablesHealth } from './aegis-schema';
