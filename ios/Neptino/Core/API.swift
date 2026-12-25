import Foundation

/// Requests to Neptino's database and to the site's own endpoints for the app.
@MainActor
struct API {
    let session: Session

    nonisolated static let decoder: JSONDecoder = {
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        return decoder
    }()

    // MARK: Learning

    func studentCourses() async throws -> Data { try await rpc("list_student_courses") }
    func outline(_ course: String) async throws -> Data { try await site("/api/app/courses/\(course)") }

    func courseToJoin(_ course: String) async throws -> JoinCourse? {
        try Self.decoder.decode([JoinCourse].self, from: await rpc("get_join_course", ["p_course_id": course])).first
    }

    /// "pending" or "declined"; anything else means the student is in.
    func join(_ course: String) async throws -> String {
        let answer = try await rpc("join_course", ["p_course_id": course, "p_source": "app"])
        return (try? JSONDecoder().decode(String.self, from: answer)) ?? ""
    }

    // MARK: Teaching

    func taughtCourses(_ teacher: String) async throws -> Data {
        try await database("courses", query: [
            "select": "id,course_name,course_subtitle,course_description,course_image,visibility_settings",
            "teacher_id": "eq.\(teacher)", "order": "created_at.desc", "limit": "200",
        ])
    }

    func programs(of institutions: [String]) async throws -> Data {
        try await database("programs", query: [
            "select": "id,name,description,duration_label,program_courses(course_id)",
            "institution_id": "in.(\(institutions.joined(separator: ",")))", "order": "created_at.desc", "limit": "200",
        ])
    }

    func classReview(_ course: String) async throws -> Data { try await site("/api/app/courses/\(course)/class") }

    func review(_ work: String, comment: String, giveBack: Bool) async throws {
        _ = try await rpc("review_student_work", ["p_work_id": work, "p_feedback": comment, "p_reopen": giveBack])
    }

    func decide(_ course: String, students: [String], accept: Bool) async throws {
        _ = try await rpc("decide_enrollments", ["p_course_id": course, "p_student_ids": students, "p_accept": accept])
    }

    func recording(_ path: String) async throws -> URL {
        struct Signed: Decodable { let signedURL: String }
        let config = try await session.loadConfig()
        let data = try await send("storage/v1/object/sign/student-recordings/\(path)", method: "POST", body: ["expiresIn": 3600])
        let signed = try JSONDecoder().decode(Signed.self, from: data).signedURL
        guard let url = URL(string: config.supabaseUrl.absoluteString.trimmingSuffix("/") + "/storage/v1" + signed) else { throw URLError(.badURL) }
        return url
    }

    func atlas() async throws -> Data {
        try await database("encyclopedia_items", query: [
            "select": "id,title,knowledge_type,domain,era_label,summary,tags,metadata,encyclopedia_media(id,media_type,title,description,url)",
            "order": "title.asc", "limit": "1000",
        ])
    }

    // MARK: The person

    func person(_ id: String) async throws -> Person? {
        try Self.decoder.decode([Person].self, from: await database("users", query: ["select": "first_name,last_name,email,role", "id": "eq.\(id)"])).first
    }

    func memberships(_ id: String) async throws -> [Membership] {
        try Self.decoder.decode([Membership].self, from: await database("institution_memberships", query: [
            "select": "institution_id,role", "user_id": "eq.\(id)", "status": "eq.active",
        ]))
    }

    func rename(_ id: String, first: String, last: String) async throws {
        let rows = try await send("rest/v1/users", query: ["id": "eq.\(id)", "select": "id"], method: "PATCH",
                                  body: ["first_name": first, "last_name": last], headers: ["Prefer": "return=representation"])
        // Row level security answers a refused change with no rows, not with an error.
        guard try JSONDecoder().decode([[String: String]].self, from: rows).isEmpty == false else { throw Problem.message("Your name could not be saved.") }
    }

    // MARK: Atlas

    /// One turn with Atlas from a native screen: what is pointed at, and the talk so far. The site holds the rules.
    func askAtlas(over summons: Route.Summons, messages: [[String: String]]) async throws -> AtlasAnswer {
        var body: [String: Any] = ["messages": messages]
        if let about = summons.about { body["selection"] = ["text": about] }
        if let comment = summons.comment?.comment {
            body["selection"] = ["text": comment.comment, "isComment": true]
            body["card"] = try comment.card.map { try JSONSerialization.jsonObject(with: JSONEncoder().encode($0)) }
                ?? ["title": comment.task, "answer": comment.answer, "isTask": true, "handedIn": !comment.givenBack] as [String: Any]
        }
        // The student is not named: Atlas needs the work, not whose it is.
        if let item = summons.work {
            var card: [String: Any] = ["title": item.work.task, "text": item.work.prompt, "answer": item.work.answer, "isTask": true, "handedIn": true]
            if let correct = item.work.correct, let total = item.work.total { card["result"] = "\(correct) of \(total) correct" }
            (body["card"], body["courseId"], body["isReview"]) = (card, item.course.id, true)
        }
        var request = URLRequest(url: Site.page("/api/atlas/ask"))
        request.httpMethod = "POST"
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        return try JSONDecoder().decode(AtlasAnswer.self, from: try await perform(request))
    }

    /// Whether an AI answers at all, so Atlas is only offered when it can speak.
    func atlasIsConnected() async -> Bool {
        struct State: Decodable { let connected: Bool }
        return (try? JSONDecoder().decode(State.self, from: try await site("/api/atlas/ask")).connected) ?? false
    }

    // MARK: Sending

    private func rpc(_ name: String, _ body: [String: Any] = [:]) async throws -> Data {
        try await send("rest/v1/rpc/\(name)", method: "POST", body: body)
    }

    private func database(_ table: String, query: [String: String]) async throws -> Data {
        try await send("rest/v1/\(table)", query: query, method: "GET")
    }

    private func send(_ path: String, query: [String: String] = [:], method: String, body: [String: Any]? = nil, headers: [String: String] = [:]) async throws -> Data {
        let config = try await session.loadConfig()
        var request = URLRequest(url: config.supabaseUrl.appending(path: path).appending(queryItems: query.map(URLQueryItem.init)))
        request.httpMethod = method
        request.setValue(config.supabaseKey, forHTTPHeaderField: "apikey")
        for (name, value) in headers { request.setValue(value, forHTTPHeaderField: name) }
        if let body {
            request.httpBody = try JSONSerialization.data(withJSONObject: body)
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        return try await perform(request)
    }

    private func site(_ path: String) async throws -> Data { try await perform(URLRequest(url: Site.page(path))) }

    private func perform(_ original: URLRequest) async throws -> Data {
        var request = original
        request.setValue("Bearer \(try await session.token())", forHTTPHeaderField: "Authorization")
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.timeoutInterval = 20
        let (data, response) = try await URLSession.shared.data(for: request)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard !(200..<300).contains(status) else { return data }
        struct Refusal: Decodable { let error: String?; let message: String? }
        let refusal = try? JSONDecoder().decode(Refusal.self, from: data)
        // The database's own words are written for the person when it refuses something they asked for.
        throw Problem.message(status < 500 ? refusal?.error ?? refusal?.message ?? "That didn't work. Try again." : "Neptino is having trouble. Try again in a moment.")
    }
}

private extension String {
    func trimmingSuffix(_ suffix: String) -> String { hasSuffix(suffix) ? String(dropLast(suffix.count)) : self }
}
