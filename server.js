const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const app = express();

app.use(cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type"]
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '123456',
    database: 'wuye'
});

db.connect((err) => {
    if (err) {
        console.log("数据库连接失败", err);
        return;
    }
    console.log("✅ 数据库连接成功");
});

app.get('/', (req, res) => {
    res.send('智慧物业管理系统后端服务运行中');
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    db.query(
        "SELECT * FROM users WHERE username=?",
        [username],
        (err, result) => {
            if (err || result.length === 0) {
                return res.json({ success: false, msg: "用户名或密码错误" });
            }
            
            const user = result[0];
            
            bcrypt.compare(password, user.password, (bcryptErr, isMatch) => {
                if (bcryptErr) {
                    console.error("密码比对错误:", bcryptErr);
                    return res.json({ success: false, msg: "登录失败" });
                }
                
                if (isMatch) {
                    res.json({ success: true, user: user });
                } else {
                    if (user.password === password) {
                        bcrypt.hash(password, 10, (hashErr, hash) => {
                            if (!hashErr) {
                                db.query("UPDATE users SET password=? WHERE id=?", [hash, user.id]);
                            }
                        });
                        res.json({ success: true, user: user });
                    } else {
                        res.json({ success: false, msg: "用户名或密码错误" });
                    }
                }
            });
        }
    );
});

app.post('/api/register', (req, res) => {
    const { username, password, name, phone, role } = req.body;

    db.query("SELECT * FROM users WHERE username=?", [username], (err, result) => {
        if (result.length > 0) {
            return res.json({ success: false, msg: "用户名已存在" });
        }

        bcrypt.hash(password, 10, (hashErr, hash) => {
            if (hashErr) {
                console.error("密码加密错误:", hashErr);
                return res.json({ success: false, msg: "注册失败" });
            }

            db.query(
                "INSERT INTO users (username, password, name, phone, role) VALUES (?,?,?,?,?)",
                [username, hash, name, phone, role],
                (err) => {
                    if (err) {
                        console.log("注册错误", err);
                        return res.json({ success: false, msg: "注册失败" });
                    }
                    res.json({ success: true });
                }
            );
        });
    });
});

app.post('/api/reset-pwd', (req, res) => {
    const { username, phone, newPassword } = req.body;
    db.query("SELECT * FROM users WHERE username=? AND phone=?", [username, phone], (err, result) => {
        if (result.length === 0) return res.json({ success: false, msg: "用户不存在" });
        
        bcrypt.hash(newPassword, 10, (hashErr, hash) => {
            if (hashErr) {
                console.error("密码加密错误:", hashErr);
                return res.json({ success: false, msg: "密码重置失败" });
            }
            
            db.query("UPDATE users SET password=? WHERE id=?", [hash, result[0].id], (updateErr) => {
                if (updateErr) {
                    console.error("密码更新错误:", updateErr);
                    return res.json({ success: false, msg: "密码重置失败" });
                }
                res.json({ success: true });
            });
        });
    });
});

app.get('/api/owners', (req, res) => {
    db.query("SELECT * FROM owners", (err, result) => {
        res.json(result || []);
    });
});

app.post('/api/owners', (req, res) => {
    const { room, name, phone, area, move_date } = req.body;
    db.query(
        "INSERT INTO owners (room, name, phone, area, move_date) VALUES (?,?,?,?,?)",
        [room, name, phone, parseFloat(area), move_date],
        (err, result) => {
            if (err) {
                console.log("添加业主错误", err);
                return res.json({ success: false });
            }
            res.json({ success: true, id: result.insertId });
        }
    );
});

app.put('/api/owners/:id', (req, res) => {
    const { id } = req.params;
    const { room, name, phone, area, move_date } = req.body;
    db.query(
        "UPDATE owners SET room=?, name=?, phone=?, area=?, move_date=? WHERE id=?",
        [room, name, phone, parseFloat(area), move_date, id],
        (err) => {
            if (err) {
                console.log("更新业主错误", err);
                return res.json({ success: false });
            }
            res.json({ success: true });
        }
    );
});

app.delete('/api/owners/:id', (req, res) => {
    const { id } = req.params;
    db.query("DELETE FROM owners WHERE id=?", [id], (err) => {
        if (err) {
            console.log("删除业主错误", err);
            return res.json({ success: false });
        }
        res.json({ success: true });
    });
});

app.get('/api/payments', (req, res) => {
    db.query("SELECT * FROM payments", (err, result) => {
        res.json(result || []);
    });
});

app.post('/api/payments', (req, res) => {
    const { room, owner, type, amount, status } = req.body;
    db.query(
        "INSERT INTO payments (room, owner, type, amount, status) VALUES (?,?,?,?,?)",
        [room, owner, type, parseFloat(amount), status],
        (err, result) => {
            if (err) {
                console.log("添加缴费错误", err);
                return res.json({ success: false });
            }
            res.json({ success: true, id: result.insertId });
        }
    );
});

app.put('/api/payments/:id', (req, res) => {
    const { id } = req.params;
    const { room, owner, type, amount, status } = req.body;
    db.query(
        "UPDATE payments SET room=?, owner=?, type=?, amount=?, status=? WHERE id=?",
        [room, owner, type, parseFloat(amount), status, id],
        (err) => {
            if (err) {
                console.log("更新缴费记录错误", err);
                return res.json({ success: false });
            }
            res.json({ success: true });
        }
    );
});

app.delete('/api/payments/:id', (req, res) => {
    const { id } = req.params;
    db.query("DELETE FROM payments WHERE id=?", [id], (err) => {
        if (err) {
            console.log("删除缴费错误", err);
            return res.json({ success: false });
        }
        res.json({ success: true });
    });
});

app.get('/api/repairs', (req, res) => {
    db.query("SELECT * FROM repairs", (err, result) => {
        res.json(result || []);
    });
});

app.post('/api/repairs', (req, res) => {
    const { room, owner, content, status } = req.body;
    db.query(
        "INSERT INTO repairs (room, owner, content, status) VALUES (?,?,?,?)",
        [room, owner, content, status],
        (err, result) => {
            if (err) {
                console.log("添加报修错误", err);
                return res.json({ success: false });
            }
            res.json({ success: true, id: result.insertId });
        }
    );
});

app.put('/api/repairs/:id', (req, res) => {
    const { id } = req.params;
    const { status, repairman } = req.body;
    
    if (repairman) {
        db.query(
            "UPDATE repairs SET status=?, repairman=? WHERE id=?",
            [status, repairman, id],
            (err) => {
                if (err) {
                    console.log("更新报修状态错误", err);
                    return res.json({ success: false });
                }
                res.json({ success: true });
            }
        );
    } else {
        db.query(
            "UPDATE repairs SET status=? WHERE id=?",
            [status, id],
            (err) => {
                if (err) {
                    console.log("更新报修状态错误", err);
                    return res.json({ success: false });
                }
                res.json({ success: true });
            }
        );
    }
});

app.delete('/api/repairs/:id', (req, res) => {
    const { id } = req.params;
    db.query("DELETE FROM repairs WHERE id=?", [id], (err) => {
        if (err) {
            console.log("删除报修错误", err);
            return res.json({ success: false });
        }
        res.json({ success: true });
    });
});

app.get('/api/announcements', (req, res) => {
    db.query("SELECT * FROM announcements", (err, result) => {
        res.json(result || []);
    });
});

app.post('/api/announcements', (req, res) => {
    const { title, content } = req.body;
    db.query(
        "INSERT INTO announcements (title, content) VALUES (?,?)",
        [title, content],
        (err, result) => {
            if (err) {
                console.log("添加公告错误", err);
                return res.json({ success: false });
            }
            res.json({ success: true, id: result.insertId });
        }
    );
});

app.put('/api/announcements/:id', (req, res) => {
    const { id } = req.params;
    const { title, content } = req.body;
    db.query(
        "UPDATE announcements SET title=?, content=? WHERE id=?",
        [title, content, id],
        (err) => {
            if (err) {
                console.log("更新公告错误", err);
                return res.json({ success: false });
            }
            res.json({ success: true });
        }
    );
});

app.delete('/api/announcements/:id', (req, res) => {
    const { id } = req.params;
    db.query("DELETE FROM announcements WHERE id=?", [id], (err) => {
        if (err) {
            console.log("删除公告错误", err);
            return res.json({ success: false });
        }
        res.json({ success: true });
    });
});

// 水电费记录 API
app.get('/api/utility-records', (req, res) => {
    db.query("SELECT * FROM utility_records ORDER BY month, id", (err, result) => {
        res.json(result || []);
    });
});

app.post('/api/utility-records', (req, res) => {
    const { room, owner, month, water_usage, water_cost, electric_usage, electric_cost } = req.body;
    db.query(
        "INSERT INTO utility_records (room, owner, month, water_usage, water_cost, electric_usage, electric_cost) VALUES (?,?,?,?,?,?,?)",
        [room, owner, month, parseInt(water_usage), parseFloat(water_cost), parseInt(electric_usage), parseFloat(electric_cost)],
        (err, result) => {
            if (err) {
                console.log("添加水电记录错误", err);
                return res.json({ success: false });
            }
            res.json({ success: true, id: result.insertId });
        }
    );
});

app.delete('/api/utility-records/:id', (req, res) => {
    const { id } = req.params;
    db.query("DELETE FROM utility_records WHERE id=?", [id], (err) => {
        if (err) {
            console.log("删除水电记录错误", err);
            return res.json({ success: false });
        }
        res.json({ success: true });
    });
});

app.put('/api/utility-records/:id', (req, res) => {
    const { id } = req.params;
    const { water_usage, water_cost, electric_usage, electric_cost } = req.body;
    db.query(
        "UPDATE utility_records SET water_usage=?, water_cost=?, electric_usage=?, electric_cost=? WHERE id=?",
        [parseInt(water_usage), parseFloat(water_cost), parseInt(electric_usage), parseFloat(electric_cost), id],
        (err) => {
            if (err) {
                console.log("更新水电记录错误", err);
                return res.json({ success: false });
            }
            res.json({ success: true });
        }
    );
});

// 用户管理 API
app.get('/api/users', (req, res) => {
    db.query("SELECT * FROM users", (err, result) => {
        res.json(result || []);
    });
});

app.post('/api/users', (req, res) => {
    const { username, password, name, phone, role } = req.body;
    bcrypt.hash(password, 10, (hashErr, hash) => {
        if (hashErr) {
            console.error("密码加密错误:", hashErr);
            return res.json({ success: false, msg: "创建用户失败" });
        }
        db.query(
            "INSERT INTO users (username, password, name, phone, role) VALUES (?,?,?,?,?)",
            [username, hash, name, phone, role],
            (err, result) => {
                if (err) {
                    console.log("添加用户错误", err);
                    return res.json({ success: false, msg: "用户名已存在" });
                }
                res.json({ success: true, id: result.insertId });
            }
        );
    });
});

app.put('/api/users/:id', (req, res) => {
    const { id } = req.params;
    const { username, name, phone, role } = req.body;
    db.query(
        "UPDATE users SET username=?, name=?, phone=?, role=? WHERE id=?",
        [username, name, phone, role, id],
        (err) => {
            if (err) {
                console.log("更新用户错误", err);
                return res.json({ success: false });
            }
            res.json({ success: true });
        }
    );
});

app.delete('/api/users/:id', (req, res) => {
    const { id } = req.params;
    db.query("DELETE FROM users WHERE id=?", [id], (err) => {
        if (err) {
            console.log("删除用户错误", err);
            return res.json({ success: false });
        }
        res.json({ success: true });
    });
});

app.post('/api/users/reset-pwd', (req, res) => {
    const { id, newPassword } = req.body;
    bcrypt.hash(newPassword, 10, (hashErr, hash) => {
        if (hashErr) {
            console.error("密码加密错误:", hashErr);
            return res.json({ success: false, msg: "密码重置失败" });
        }
        db.query("UPDATE users SET password=? WHERE id=?", [hash, id], (updateErr) => {
            if (updateErr) {
                console.error("密码更新错误:", updateErr);
                return res.json({ success: false, msg: "密码重置失败" });
            }
            res.json({ success: true });
        });
    });
});

// 更新报修 API - 支持分配维修员
app.put('/api/repairs/:id', (req, res) => {
    const { id } = req.params;
    const { status, repairman } = req.body;
    db.query(
        "UPDATE repairs SET status=?, repairman=? WHERE id=?",
        [status, repairman, id],
        (err) => {
            if (err) {
                console.log("更新报修状态错误", err);
                return res.json({ success: false });
            }
            res.json({ success: true });
        }
    );
});

app.listen(3000, () => {
    console.log("服务已启动：http://localhost:3000");
});
