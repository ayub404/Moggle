-- Prison Break! (Roblox / Luau)
-- Put this file in ServerScriptService as a Script (or open the whole folder
-- with Rojo). On Play it builds the entire prison by itself:
--   Cell Block -> Laser Hallway -> Parkour Pit -> Keycard Room (+ guard)
--   -> Yard Gate -> FREEDOM pad, with checkpoints, coins and objectives.

local Players = game:GetService("Players")
local Workspace = game:GetService("Workspace")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local RunService = game:GetService("RunService")

----------------------------------------------------------------------
-- Config
----------------------------------------------------------------------
local GROUND_Y = 0
local WALL_H = 14
local DOOR_W, DOOR_H = 8, 9

local C = {
    floor = Color3.fromRGB(105, 110, 120),
    floorDark = Color3.fromRGB(70, 75, 85),
    wall = Color3.fromRGB(150, 155, 165),
    wallTrim = Color3.fromRGB(245, 158, 11),
    bars = Color3.fromRGB(55, 60, 70),
    door = Color3.fromRGB(220, 38, 38),
    neonGreen = Color3.fromRGB(34, 197, 94),
    neonCyan = Color3.fromRGB(34, 211, 238),
    gold = Color3.fromRGB(250, 204, 21),
    laserRed = Color3.fromRGB(239, 68, 68),
    toxic = Color3.fromRGB(132, 204, 22),
    white = Color3.fromRGB(248, 250, 252),
    wood = Color3.fromRGB(146, 64, 14),
    grass = Color3.fromRGB(74, 222, 128),
}

local Prison = Instance.new("Folder")
Prison.Name = "PrisonBreak"
Prison.Parent = Workspace

local animated = {}      -- {kind=..., part=..., ...}
local checkpoints = {}   -- [player] = CFrame
local hasKeycard = {}    -- [player] = true
local lastWinAt = {}     -- [player] = os.clock() (win pad debounce)
local lastCaughtAt = {}  -- [player] = os.clock() (guard debounce)

----------------------------------------------------------------------
-- Small builders
----------------------------------------------------------------------
local function part(parent, name, size, cf, color, material)
    local p = Instance.new("Part")
    p.Name = name
    p.Size = size
    p.CFrame = cf
    p.Anchored = true
    p.Color = color
    p.Material = material or Enum.Material.SmoothPlastic
    p.TopSurface = Enum.SurfaceType.Smooth
    p.BottomSurface = Enum.SurfaceType.Smooth
    p.Parent = parent
    return p
end

local function box(parent, name, sx, sy, sz, x, y, z, color, material)
    return part(parent, name, Vector3.new(sx, sy, sz), CFrame.new(x, y, z), color, material)
end

local function sign(parent, text, x, y, z, color)
    local holder = part(parent, "Sign", Vector3.new(1, 1, 1), CFrame.new(x, y, z), C.white)
    holder.Transparency = 1
    holder.CanCollide = false
    local gui = Instance.new("BillboardGui")
    gui.Size = UDim2.new(14, 0, 3.2, 0)
    gui.StudsOffset = Vector3.new(0, 0, 0)
    gui.AlwaysOnTop = false
    gui.Parent = holder
    local label = Instance.new("TextLabel")
    label.Size = UDim2.new(1, 0, 1, 0)
    label.BackgroundTransparency = 1
    label.Text = text
    label.Font = Enum.Font.FredokaOne
    label.TextScaled = true
    label.TextColor3 = color or C.white
    label.TextStrokeTransparency = 0.35
    label.Parent = gui
    return holder
end

local function prompt(parentPart, actionText, objectText, fn)
    local pr = Instance.new("ProximityPrompt")
    pr.ActionText = actionText
    pr.ObjectText = objectText
    pr.MaxActivationDistance = 12
    pr.RequiresLineOfSight = false
    pr.Parent = parentPart
    pr.Triggered:Connect(fn)
    return pr
end

local function setObjective(player, text)
    player:SetAttribute("Objective", text)
end

local function message(player, text)
    player:SetAttribute("Message", text)
    player:SetAttribute("MessageAt", os.clock())
end

local function addCoins(player, n)
    local stats = player:FindFirstChild("leaderstats")
    if stats then
        local coins = stats:FindFirstChild("Coins")
        if coins then coins.Value += n end
    end
end

local function getPlayerFromHit(hit)
    local character = hit.Parent
    if character and character:IsA("Model") then
        local humanoid = character:FindFirstChildOfClass("Humanoid")
        if humanoid and humanoid.Health > 0 then
            return Players:GetPlayerFromCharacter(character), humanoid, character
        end
    end
    return nil, nil, nil
end

local function killPart(p, flipMessage)
    p.Touched:Connect(function(hit)
        local player, humanoid = getPlayerFromHit(hit)
        if player and humanoid then
            if flipMessage then message(player, flipMessage) end
            humanoid.Health = 0
        end
    end)
end

local function openDoor(door)
    if door:GetAttribute("Opened") then return end
    door:SetAttribute("Opened", true)
    local target = door.CFrame * CFrame.new(0, -DOOR_H - 1, 0)
    local tween = TweenService:Create(
        door,
        TweenInfo.new(0.9, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
        { CFrame = target }
    )
    tween:Play()
    tween.Completed:Connect(function()
        door.CanCollide = false
        door.Transparency = 0.85
    end)
end

-- Wall at x with a doorway gap (|z| < DOOR_W/2), lintel above the gap
-- (skip the lintel when the route passes through the TOP of the doorway).
local function partition(x, halfW, withDoor, noLintel)
    local group = Instance.new("Folder")
    group.Name = "Partition_" .. tostring(x)
    group.Parent = Prison
    local sideLen = halfW - DOOR_W / 2
    if sideLen > 0 then
        box(group, "Wall", 1, WALL_H, sideLen, x, WALL_H / 2, -(DOOR_W / 2 + sideLen / 2), C.wall, Enum.Material.Concrete)
        box(group, "Wall", 1, WALL_H, sideLen, x, WALL_H / 2, (DOOR_W / 2 + sideLen / 2), C.wall, Enum.Material.Concrete)
    end
    if not noLintel then
        box(group, "Lintel", 1, WALL_H - DOOR_H, DOOR_W, x, DOOR_H + (WALL_H - DOOR_H) / 2, 0, C.wall, Enum.Material.Concrete)
        -- orange stripe so doorways read clearly
        box(group, "Stripe", 1.06, 1, DOOR_W, x, DOOR_H + 0.6, 0, C.wallTrim)
    end
    local door = nil
    if withDoor then
        door = box(group, "Door", 1, DOOR_H, DOOR_W, x, DOOR_H / 2, 0, C.door)
        door:SetAttribute("Opened", false)
        -- jail bars on the door face
        for i = -3, 3 do
            box(door, "Bar", 1.14, DOOR_H - 1, 0.35, 0, 0, i * 1.05, C.bars, Enum.Material.Metal)
        end
    end
    return door
end

local function room(name, x1, x2, halfW, opts)
    opts = opts or {}
    local folder = Instance.new("Folder")
    folder.Name = name
    folder.Parent = Prison
    local len = x2 - x1
    local cx = (x1 + x2) / 2
    local floorMat = opts.floorMaterial or Enum.Material.Slate
    box(folder, "Floor", len, 2, halfW * 2, cx, -1, 0, opts.floorColor or C.floor, floorMat)
    box(folder, "WallNorth", len, WALL_H, 1, cx, WALL_H / 2, -halfW, C.wall, Enum.Material.Concrete)
    box(folder, "WallSouth", len, WALL_H, 1, cx, WALL_H / 2, halfW, C.wall, Enum.Material.Concrete)
    if opts.ceil then
        box(folder, "Ceiling", len, 1, halfW * 2, cx, WALL_H + 0.5, 0, C.floorDark)
        for lx = x1 + 7, x2 - 4, 12 do
            local lamp = box(folder, "Lamp", 6, 0.4, 2, lx, WALL_H - 0.4, 0, Color3.fromRGB(255, 244, 190), Enum.Material.Neon)
            lamp.CanCollide = false
            local light = Instance.new("PointLight")
            light.Range = 18
            light.Brightness = 1.4
            light.Color = Color3.fromRGB(255, 230, 170)
            light.Parent = lamp
        end
    end
    return folder
end

local function checkpointPad(parent, stage, x, y, z)
    local pad = box(parent, "Checkpoint" .. stage, 7, 0.6, 7, x, y + 0.3, z, C.neonCyan, Enum.Material.Neon)
    pad.CanCollide = false
    pad:SetAttribute("Stage", stage)
    pad.Touched:Connect(function(hit)
        local player = getPlayerFromHit(hit)
        if player then
            checkpoints[player] = CFrame.new(x, y + 4, z)
        end
    end)
    return pad
end

local function coin(parent, x, y, z)
    local c = part(parent, "Coin", Vector3.new(2, 2, 0.45),
        CFrame.new(x, y, z) * CFrame.Angles(0, 0, math.rad(90)), C.gold, Enum.Material.Neon)
    c.CanCollide = false
    c:SetAttribute("Taken", false)
    table.insert(animated, { kind = "spin", part = c, speed = 2.4, angle = 0 })
    c.Touched:Connect(function(hit)
        if c:GetAttribute("Taken") then return end
        local player = getPlayerFromHit(hit)
        if player then
            c:SetAttribute("Taken", true)
            c.Transparency = 1
            addCoins(player, 1)
            message(player, "+1 coin!")
        end
    end)
    return c
end

-- Rotating laser beam centred on a pole. Jump the low ones, duck under the high one timing-wise.
local function laser(parent, x, y, z, length, speed)
    local poleH = y + 2
    local pole = part(parent, "LaserPole", Vector3.new(1.2, poleH, 1.2),
        CFrame.new(x, poleH / 2, z) * CFrame.Angles(0, 0, math.rad(90)), C.bars, Enum.Material.Metal)
    pole.Shape = Enum.PartType.Cylinder
    local beam = box(parent, "Laser", length, 0.45, 0.45, x, y, z, C.laserRed, Enum.Material.Neon)
    beam.CanCollide = false
    table.insert(animated, { kind = "rotateY", part = beam, speed = speed, angle = math.random() * 3 })
    killPart(beam, "ZAP! Watch out for the lasers!")
    return beam
end

local function confettiBurst(x, y, z)
    local colors = { C.laserRed, C.neonCyan, C.gold, C.neonGreen, Color3.fromRGB(168, 85, 247) }
    for i = 1, 36 do
        local p = box(Prison, "Confetti", 0.8, 0.25, 1.3, x, y, z, colors[(i % #colors) + 1], Enum.Material.Neon)
        p.CanCollide = false
        table.insert(animated, {
            kind = "confetti", part = p,
            vx = (math.random() - 0.5) * 26, vy = 26 + math.random() * 22, vz = (math.random() - 0.5) * 26,
            spin = (math.random() - 0.5) * 12, life = 2.4,
        })
    end
end

----------------------------------------------------------------------
-- Build the prison
----------------------------------------------------------------------
local cellRoom = room("CellBlock", -34, 0, 16, { ceil = true })
room("LaserHall", 0, 56, 10, { ceil = true })
local parkourRoom = room("ParkourPit", 56, 112, 14, {})
room("KeycardRoom", 112, 152, 14, { ceil = true })
local yard = room("Yard", 152, 196, 18, { ceil = false, floorColor = C.grass, floorMaterial = Enum.Material.Grass })

-- west wall of the cell block
box(cellRoom, "WallWest", 1, WALL_H, 32, -34, WALL_H / 2, 0, C.wall, Enum.Material.Concrete)

-- partitions / doors between rooms
local cellDoor = partition(0, 16, true)
partition(56, 14, false)
partition(112, 14, false, true) -- parkour exits high, through the top of the doorway
local yardGate = partition(152, 18, true)

-- east freedom wall + fence tops for the yard
box(yard, "FreedomWall", 1, WALL_H, 36, 196, WALL_H / 2, 0, C.wall, Enum.Material.Concrete)
sign(yard, "FREEDOM!", 192, 16, 0, C.gold)
for _, sx in ipairs({ -60, -40, -20, 0, 20, 40, 60 }) do
    box(yard, "FencePost", 0.6, 20, 0.6, 196, 10, sx / 2, C.bars, Enum.Material.Metal)
end

sign(cellRoom, "CELL BLOCK A", -18, 12, 0, C.neonCyan)
sign(Prison, "LASER HALL — jump or time it!", 28, 12, 0, C.laserRed)
sign(parkourRoom, "PARKOUR PIT", 84, 13, 0, C.toxic)
sign(Prison, "KEYCARD ROOM", 132, 12, 0, C.gold)
sign(yard, "THE YARD", 170, 13, 0, C.neonGreen)

-- trees outside the freedom wall
for _, tz in ipairs({ -14, 12 }) do
    local trunk = part(yard, "TreeTrunk", Vector3.new(1.6, 7, 1.6), CFrame.new(206, 3.5, tz), C.wood, Enum.Material.Wood)
    local top = part(yard, "TreeTop", Vector3.new(8, 8, 8), CFrame.new(206, 11, tz), Color3.fromRGB(34, 197, 94), Enum.Material.Grass)
    top.Shape = Enum.PartType.Ball
    trunk.Name = "Tree"
end

-- Cell props: bed, toilet, table
box(cellRoom, "BedFrame", 10, 1.5, 5, -28, 1.2, -10, C.wood, Enum.Material.Wood)
box(cellRoom, "Mattress", 9.4, 1, 4.4, -28, 2.4, -10, Color3.fromRGB(59, 130, 246))
box(cellRoom, "Pillow", 3, 1, 3.4, -31.5, 3.1, -10, C.white)
local toilet = part(cellRoom, "Toilet", Vector3.new(3, 3.4, 3), CFrame.new(-28, 1.7, 11), C.white)
toilet.Shape = Enum.PartType.Cylinder
box(cellRoom, "Table", 6, 0.6, 4, -10, 2.6, 10, C.wood, Enum.Material.Wood)
box(cellRoom, "TableLeg", 1, 2.4, 1, -12, 1.2, 10, C.bars, Enum.Material.Metal)
box(cellRoom, "TableLeg", 1, 2.4, 1, -8, 1.2, 10, C.bars, Enum.Material.Metal)

-- Spawn pad (visual) + real SpawnLocation inside the cell
local spawnPad = box(cellRoom, "SpawnPad", 8, 0.5, 8, -20, 0.25, 0, C.neonGreen, Enum.Material.Neon)
spawnPad.CanCollide = false
local spawnLocation = Instance.new("SpawnLocation")
spawnLocation.Name = "CellSpawn"
spawnLocation.Size = Vector3.new(8, 1, 8)
spawnLocation.CFrame = CFrame.new(-20, 0.5, 0)
spawnLocation.Anchored = true
spawnLocation.Transparency = 0.6
spawnLocation.Color = C.neonGreen
spawnLocation.Material = Enum.Material.Neon
spawnLocation.Neutral = true
spawnLocation.AllowTeamChangeOnTouch = false
spawnLocation.Duration = 0
spawnLocation.Parent = cellRoom

-- Cell door button pedestal
box(cellRoom, "ButtonPedestal", 2.4, 3, 2.4, -5, 1.5, -9, C.bars, Enum.Material.Metal)
local cellButton = box(cellRoom, "CellButton", 2, 1, 2, -5, 3.4, -9, C.neonGreen, Enum.Material.Neon)
sign(cellRoom, "PRESS!", -5, 7.5, -9, C.neonGreen)
prompt(cellButton, "Press!", "Cell Door", function(player)
    if cellDoor:GetAttribute("Opened") then return end
    openDoor(cellDoor)
    setObjective(player, "Cross the Laser Hall — jump the low beams, time the high one!")
    message(player, "Cell door opened!")
end)

-- Laser hall
local laserFolder = Instance.new("Folder"); laserFolder.Name = "Lasers"; laserFolder.Parent = Prison
laser(laserFolder, 16, 1.4, 0, 17, 0.9)
laser(laserFolder, 30, 4.2, 0, 17, -1.25)
laser(laserFolder, 44, 1.4, 0, 17, 1.5)
for i, cx in ipairs({ 8, 24, 38, 51 }) do
    box(laserFolder, "Crate", 4, 4, 4, cx, 2, (i % 2 == 0) and 7 or -7, C.wood, Enum.Material.Wood)
end

-- Parkour pit: toxic floor (starts at x=60 so the entry checkpoint strip is safe)
local toxic = box(parkourRoom, "ToxicFloor", 52, 1, 28, 86, -0.4, 0, C.toxic, Enum.Material.Neon)
killPart(toxic, "SPLASH! The pit is toxic!")

local platformData = {
    { 62, 2.0, 0 }, { 70, 3.5, -5 }, { 78, 5.0, 5 }, { 86, 6.5, 0 }, { 104, 8.5, 0 },
}
for _, d in ipairs(platformData) do
    box(parkourRoom, "Platform", 7, 1, 7, d[1], d[2], d[3], Color3.fromRGB(245, 158, 11), Enum.Material.Wood)
end
local mover = box(parkourRoom, "MovingPlatform", 8, 1, 8, 95, 7.6, 0, C.neonCyan, Enum.Material.Neon)
table.insert(animated, { kind = "moveZ", part = mover, centerZ = 0, amp = 6.5, speed = 0.9, phase = 0, lastPos = mover.Position })

-- landing ledge + stairs down into the keycard room
box(parkourRoom, "Landing", 9, 1, 9, 114, 7, 0, Color3.fromRGB(245, 158, 11), Enum.Material.Wood)
box(parkourRoom, "Stairs", 7, 1, 7, 120, 5, 0, C.floorDark)
box(parkourRoom, "Stairs", 7, 1, 7, 126, 2.6, 0, C.floorDark)

-- Keycard: floating card on a pedestal
box(Prison, "KeyPedestal", 3, 3, 3, 146, 1.5, -10, C.bars, Enum.Material.Metal)
local keycard = box(Prison, "Keycard", 3.4, 2.2, 0.35, 146, 4.6, -10, C.gold, Enum.Material.Neon)
keycard.CanCollide = false
keycard:SetAttribute("Taken", false)
table.insert(animated, { kind = "spinBob", part = keycard, base = keycard.CFrame, speed = 2, angle = 0 })
keycard.Touched:Connect(function(hit)
    if keycard:GetAttribute("Taken") then return end
    local player = getPlayerFromHit(hit)
    if player and not hasKeycard[player] then
        hasKeycard[player] = true
        keycard:SetAttribute("Taken", true)
        keycard.Transparency = 1
        addCoins(player, 5)
        setObjective(player, "Take the keycard to the red yard gate!")
        message(player, "Keycard get! +5 coins")
    end
end)

-- Yard gate prompt (checks the keycard server-side)
prompt(yardGate, "Use Keycard", "Yard Gate", function(player)
    if yardGate:GetAttribute("Opened") then return end
    if hasKeycard[player] then
        openDoor(yardGate)
        setObjective(player, "Run to the FREEDOM pad!")
        message(player, "Gate opened!")
    else
        message(player, "Locked! Grab the gold keycard first.")
    end
end)

-- Freedom pad (the win)
local winPad = box(yard, "FreedomPad", 15, 0.7, 15, 178, 0.35, 0, C.neonGreen, Enum.Material.Neon)
winPad.CanCollide = false
prompt(winPad, "Play Again", "Freedom Pad", function(player)
    -- full reset of this player's run (doors stay open for speedruns)
    hasKeycard[player] = false
    keycard:SetAttribute("Taken", false)
    keycard.Transparency = 0
    checkpoints[player] = CFrame.new(-20, 4, 0)
    player:SetAttribute("HasWon", false)
    setObjective(player, "Find the green button to open your cell door!")
    message(player, "Back to your cell. Escape again!")
    if player.Character then
        player.Character:PivotTo(checkpoints[player])
    end
end)
sign(yard, "YOU ARE FREE!", 178, 9, 0, C.gold)
winPad.Touched:Connect(function(hit)
    local player = getPlayerFromHit(hit)
    if not player then return end
    local now = os.clock()
    if lastWinAt[player] and now - lastWinAt[player] < 3 then return end
    lastWinAt[player] = now
    local stats = player:FindFirstChild("leaderstats")
    if stats and stats:FindFirstChild("Escapes") then
        stats.Escapes.Value += 1
    end
    addCoins(player, 10)
    player:SetAttribute("HasWon", true)
    player:SetAttribute("WinAt", now)
    setObjective(player, "You escaped! Play again from the cell — press the green button!")
    confettiBurst(178, 10, 0)
end)

-- Checkpoints (touch pads)
checkpointPad(Prison, 2, 8, 0, 0)
checkpointPad(parkourRoom, 3, 58, 0, 0)
checkpointPad(parkourRoom, 4, 114, 7.5, 0)
checkpointPad(Prison, 5, 124, 0, 0)
checkpointPad(yard, 6, 160, 0, 0)

-- Coins along the route
for _, pos in ipairs({
    { -12, 3, 0 }, { -24, 3, -8 },
    { 12, 3, 6 }, { 22, 3, -6 }, { 36, 3, 6 }, { 47, 3, -6 },
    { 62, 5, 0 }, { 78, 8, 5 }, { 95, 11, 0 }, { 104, 11.5, 0 },
    { 132, 3, -8 }, { 140, 3, 8 },
}) do
    coin(Prison, pos[1], pos[2], pos[3])
end

-- Patrolling guard dummy (blocky character, pure parts)
local function buildGuard()
    local guard = Instance.new("Model")
    guard.Name = "Guard"
    local function gpart(name, size, cf, color)
        local p = part(guard, name, size, cf, color)
        return p
    end
    local torso = gpart("Torso", Vector3.new(2, 2.4, 1), CFrame.new(0, 3.6, 0), Color3.fromRGB(30, 64, 175))
    gpart("Head", Vector3.new(1.3, 1.3, 1.3), CFrame.new(0, 5.5, 0), Color3.fromRGB(251, 191, 36))
    gpart("Hat", Vector3.new(1.7, 0.5, 1.7), CFrame.new(0, 6.35, 0), Color3.fromRGB(30, 64, 175))
    gpart("HatTop", Vector3.new(1.3, 0.9, 1.3), CFrame.new(0, 6.9, 0), Color3.fromRGB(30, 64, 175))
    gpart("LegL", Vector3.new(0.8, 2.4, 0.8), CFrame.new(-0.55, 1.2, 0), Color3.fromRGB(29, 78, 216))
    gpart("LegR", Vector3.new(0.8, 2.4, 0.8), CFrame.new(0.55, 1.2, 0), Color3.fromRGB(29, 78, 216))
    gpart("ArmL", Vector3.new(0.7, 2, 0.7), CFrame.new(-1.5, 3.8, 0), Color3.fromRGB(30, 64, 175))
    gpart("ArmR", Vector3.new(0.7, 2, 0.7), CFrame.new(1.5, 3.8, 0), Color3.fromRGB(30, 64, 175))
    guard.PrimaryPart = torso
    guard:PivotTo(CFrame.new(128, GROUND_Y, 6))
    guard.Parent = Prison
    return guard
end

local guard = buildGuard()
local guardState = { x = 128, dir = 1, speed = 6, minX = 120, maxX = 144, z = 6 }

----------------------------------------------------------------------
-- Player session handling
----------------------------------------------------------------------
local function ensureLeaderstats(player)
    local stats = Instance.new("Folder")
    stats.Name = "leaderstats"
    local coins = Instance.new("IntValue"); coins.Name = "Coins"; coins.Value = 0; coins.Parent = stats
    local escapes = Instance.new("IntValue"); escapes.Name = "Escapes"; escapes.Value = 0; escapes.Parent = stats
    stats.Parent = player
end

local CELL_SPAWN = CFrame.new(-20, 4, 0)

Players.PlayerAdded:Connect(function(player)
    ensureLeaderstats(player)
    checkpoints[player] = CELL_SPAWN
    hasKeycard[player] = false
    player:SetAttribute("Objective", "Find the green button to open your cell door!")
    player:SetAttribute("HasWon", false)
    player.CharacterAdded:Connect(function(character)
        local root = character:WaitForChild("HumanoidRootPart", 10)
        if root and checkpoints[player] then
            character:PivotTo(checkpoints[player])
        end
    end)
end)

Players.PlayerRemoving:Connect(function(player)
    checkpoints[player] = nil
    hasKeycard[player] = nil
    lastWinAt[player] = nil
    lastCaughtAt[player] = nil
end)

----------------------------------------------------------------------
-- Animation loop: lasers, coins, mover (with carry), guard, confetti
----------------------------------------------------------------------
local function carryRiders(moverPart, delta)
    if delta.Magnitude < 0.001 then return end
    for _, player in ipairs(Players:GetPlayers()) do
        local character = player.Character
        local root = character and character:FindFirstChild("HumanoidRootPart")
        if root then
            local rel = root.Position - moverPart.Position
            local half = moverPart.Size / 2
            if math.abs(rel.X) <= half.X + 1 and math.abs(rel.Z) <= half.Z + 1
                and rel.Y > half.Y - 1 and rel.Y < half.Y + 4 then
                root.CFrame = root.CFrame + delta
            end
        end
    end
end

RunService.Heartbeat:Connect(function(dt)
    local now = os.clock()
    for _, item in ipairs(animated) do
        if item.kind == "rotateY" then
            item.angle += item.speed * dt
            local p = item.part
            p.CFrame = CFrame.new(p.Position) * CFrame.Angles(0, item.angle, 0)
        elseif item.kind == "spin" then
            item.angle += item.speed * dt
            local p = item.part
            p.CFrame = CFrame.new(p.Position) * CFrame.Angles(0, item.angle, math.rad(90))
        elseif item.kind == "spinBob" then
            item.angle += item.speed * dt
            item.part.CFrame = item.base * CFrame.Angles(0, item.angle, 0) + Vector3.new(0, math.sin(now * 2.2) * 0.35, 0)
        elseif item.kind == "moveZ" then
            local p = item.part
            local z = item.centerZ + math.sin(now * item.speed + item.phase) * item.amp
            local newPos = Vector3.new(p.Position.X, p.Position.Y, z)
            local delta = newPos - item.lastPos
            carryRiders(p, delta)
            p.CFrame = CFrame.new(newPos)
            item.lastPos = newPos
        elseif item.kind == "confetti" then
            item.life -= dt
            item.vy -= 55 * dt
            local p = item.part
            p.CFrame = p.CFrame * CFrame.new(item.vx * dt, item.vy * dt, item.vz * dt) * CFrame.Angles(item.spin * dt, 0, 0)
            if item.life <= 0 or p.Position.Y < 0.3 then
                table.insert(animated, { kind = "dead" })
                p:Destroy()
            end
        end
    end
    -- purge finished entries (iterate backwards)
    for i = #animated, 1, -1 do
        if animated[i].kind == "dead" then
            table.remove(animated, i)
        end
    end

    -- guard patrol + catch
    guardState.x += guardState.dir * guardState.speed * dt
    if guardState.x > guardState.maxX then guardState.dir = -1 end
    if guardState.x < guardState.minX then guardState.dir = 1 end
    local lookTarget = Vector3.new(guardState.x + guardState.dir * 10, GROUND_Y, guardState.z)
    guard:PivotTo(CFrame.lookAt(Vector3.new(guardState.x, GROUND_Y, guardState.z), lookTarget))
    for _, player in ipairs(Players:GetPlayers()) do
        local character = player.Character
        local root = character and character:FindFirstChild("HumanoidRootPart")
        local humanoid = character and character:FindFirstChildOfClass("Humanoid")
        if root and humanoid and humanoid.Health > 0 then
            local dist = (Vector3.new(root.Position.X, 0, root.Position.Z) - Vector3.new(guardState.x, 0, guardState.z)).Magnitude
            if dist < 4.5 and root.Position.X > 114 and root.Position.X < 152 then
                if not lastCaughtAt[player] or now - lastCaughtAt[player] > 2 then
                    lastCaughtAt[player] = now
                    message(player, "CAUGHT! The guard sent you back!")
                    humanoid.Health = 0
                end
            end
        end
    end
end)

print("[PrisonBreak] Prison built. Press Play and escape!")
